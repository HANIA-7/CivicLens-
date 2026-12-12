import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { generateContent } = vi.hoisted(() => ({ generateContent: vi.fn() }));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

import { AI_MODEL_FALLBACK, generateJson } from "./gemini";

const params = {
  images: [{ bytes: new Uint8Array([1, 2, 3]), mimeType: "image/jpeg" }],
  prompt: "test prompt",
  systemInstruction: "test system",
  responseSchema: { type: "object" },
};

describe("Gemini JSON provider", () => {
  beforeEach(() => {
    process.env.GEMINI_API_KEY = "test-key-not-real";
    process.env.GEMINI_MODEL = "gemini-3.5-flash";
    generateContent.mockReset();
  });

  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;
  });

  it("returns text and the model name on the first success", async () => {
    generateContent.mockResolvedValueOnce({ text: '{"ok":true}' });
    const result = await generateJson(params);
    expect(result.text).toBe('{"ok":true}');
    expect(result.model).toBe("gemini-3.5-flash");
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it("retries once on a 429 and then succeeds", async () => {
    generateContent
      .mockRejectedValueOnce(new Error("429 rate limit"))
      .mockResolvedValueOnce({ text: '{"retried":true}' });

    const result = await generateJson(params);
    expect(result.text).toBe('{"retried":true}');
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it("throws a safe error when every attempt fails", async () => {
    generateContent.mockRejectedValue(new Error("429 quota exceeded"));
    await expect(generateJson(params)).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      message: expect.stringMatching(/unavailable/i),
    });
  });

  it("throws a safe error on an empty model answer", async () => {
    generateContent.mockResolvedValue({ text: "" });
    await expect(generateJson(params)).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });

  it("moves to the fallback model when the configured name is missing", async () => {
    generateContent
      .mockRejectedValueOnce(new Error("model not found"))
      .mockResolvedValueOnce({ text: '{"fallback":true}' });

    const result = await generateJson(params);
    expect(result.model).toBe(AI_MODEL_FALLBACK);
  });
});
