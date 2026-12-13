import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { generateContent } = vi.hoisted(() => ({ generateContent: vi.fn() }));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

import {
  ATTEMPT_TIMEOUT_MS,
  DEFAULT_MODEL_CHAIN,
  TOTAL_BUDGET_MS,
  classifyAiError,
  generateJson,
  resolveModelChain,
  setModelStateStore,
  type BlockedModel,
  type ModelStateStore,
} from "./gemini";

const params = {
  images: [{ bytes: new Uint8Array([1, 2, 3]), mimeType: "image/jpeg" }],
  prompt: "test prompt",
  systemInstruction: "test system",
  responseSchema: { type: "object" },
};

function memoryStore(): ModelStateStore & { blocked: Map<string, BlockedModel> } {
  const blocked = new Map<string, BlockedModel>();
  return {
    blocked,
    async listBlocked() {
      return new Map(blocked);
    },
    async block(model, blockedUntil, lastError) {
      blocked.set(model, { model, blockedUntil, lastError });
    },
    async note(model, lastError) {
      blocked.set(model, { model, blockedUntil: 0, lastError });
    },
    async clear(model) {
      blocked.delete(model);
    },
  };
}

describe("model chain", () => {
  beforeEach(() => {
    process.env.GEMINI_API_KEY = "test-key-not-real";
    process.env.GEMINI_MODEL = "gemini-first";
    delete process.env.AI_MODEL_CHAIN;
    generateContent.mockReset();
    setModelStateStore(memoryStore());
  });

  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;
    delete process.env.AI_MODEL_CHAIN;
    vi.restoreAllMocks();
  });

  it("starts with GEMINI_MODEL, then the default chain, without duplicates", () => {
    const chain = resolveModelChain();
    expect(chain[0]).toBe("gemini-first");
    for (const model of DEFAULT_MODEL_CHAIN) expect(chain).toContain(model);
    expect(new Set(chain).size).toBe(chain.length);
  });

  it("uses AI_MODEL_CHAIN as an override", () => {
    process.env.AI_MODEL_CHAIN = "model-a, model-b";
    expect(resolveModelChain()).toEqual(["gemini-first", "model-a", "model-b"]);
  });

  it("returns the text, the model and the provider on the first success", async () => {
    generateContent.mockResolvedValueOnce({ text: '{"ok":true}' });
    const result = await generateJson(params);
    expect(result).toEqual({
      text: '{"ok":true}',
      model: "gemini-first",
      provider: "google",
      latencyMs: expect.any(Number),
    });
  });

  it("tries the models in order and returns the first answer", async () => {
    generateContent
      .mockRejectedValueOnce(new Error("503 service unavailable"))
      .mockRejectedValueOnce(new Error("503 service unavailable"))
      .mockResolvedValueOnce({ text: '{"second":true}' });
    // Two failed attempts on the first model, then the second model answers.

    const result = await generateJson(params);
    expect(result.text).toBe('{"second":true}');
    expect(result.model).not.toBe("gemini-first");
    // Every model returns the same shape.
    expect(Object.keys(result).sort()).toEqual(["latencyMs", "model", "provider", "text"]);
  });

  it("blocks a model on quota and skips it on the next request", async () => {
    const store = memoryStore();
    setModelStateStore(store);

    generateContent
      .mockRejectedValueOnce(new Error("429 quota exceeded, retry in 30s"))
      .mockRejectedValueOnce(new Error("429 quota exceeded, retry in 30s"))
      .mockResolvedValueOnce({ text: '{"fallback":true}' });

    const first = await generateJson(params);
    expect(first.model).not.toBe("gemini-first");
    expect(store.blocked.has("gemini-first")).toBe(true);

    generateContent.mockReset();
    generateContent.mockResolvedValueOnce({ text: '{"again":true}' });
    const second = await generateJson(params);
    expect(second.model).not.toBe("gemini-first");
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("returns to the best model automatically when the block expires", async () => {
    const store = memoryStore();
    setModelStateStore(store);
    store.blocked.set("gemini-first", {
      model: "gemini-first",
      blockedUntil: Date.now() - 1_000,
      lastError: "429 earlier",
    });

    generateContent.mockResolvedValueOnce({ text: '{"back":true}' });
    const result = await generateJson(params);
    expect(result.model).toBe("gemini-first");
    expect(store.blocked.has("gemini-first")).toBe(false);
  });

  it.each([
    [new Error("400 invalid argument"), "VALIDATION_ERROR"],
    [new Error("401 API key not valid"), "SERVICE_UNAVAILABLE"],
    [new Error("403 permission denied"), "SERVICE_UNAVAILABLE"],
  ])("does not switch models on %s", async (error, code) => {
    generateContent.mockRejectedValue(error);
    await expect(generateJson(params)).rejects.toMatchObject({ code });
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("stops when the 25 s budget is gone", async () => {
    let clock = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => clock);
    generateContent.mockImplementation(async () => {
      clock += TOTAL_BUDGET_MS - 1_000;
      throw new Error("503 overloaded");
    });

    await expect(generateJson(params)).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("keeps the agreed budgets", () => {
    expect(TOTAL_BUDGET_MS).toBeLessThanOrEqual(25_000);
    expect(ATTEMPT_TIMEOUT_MS).toBeLessThanOrEqual(15_000);
  });
});

describe("classifyAiError", () => {
  it("reads a per-minute quota", () => {
    const failure = classifyAiError(new Error("429 quota exceeded"));
    expect(failure.kind).toBe("quota");
    expect(failure.retryAfterMs).toBe(60_000);
  });

  it("reads a daily quota and waits about an hour", () => {
    const failure = classifyAiError(new Error("429 daily quota per day exceeded"));
    expect(failure.retryAfterMs).toBe(3_600_000);
  });

  it("reads a retry delay", () => {
    const failure = classifyAiError(new Error("429 quota, retry in 12.5s"));
    expect(failure.retryAfterMs).toBe(12_500);
  });

  it("treats a missing model as not found, not as a bad request", () => {
    expect(classifyAiError(new Error("404 model not found")).kind).toBe("not_found");
  });

  it("treats an overload as transient", () => {
    expect(classifyAiError(new Error("503 model overloaded")).kind).toBe("overloaded");
  });
});
