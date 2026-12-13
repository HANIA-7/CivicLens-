import "server-only";
import { GoogleGenAI } from "@google/genai";
import { env, requireEnv } from "@/lib/env";
import { AppError, serviceUnavailable } from "../errors";
import { logger, sanitiseErrorMessage } from "../logger";

/** Overall budget for one AI request, across every model in the chain. */
export const TOTAL_BUDGET_MS = 25_000;
/** One attempt may not take longer than this. */
export const ATTEMPT_TIMEOUT_MS = 15_000;

/**
 * Default chain, in priority order. Only names that answered on this key on
 * 2026-12-13 are in it: `gemini-2.5-flash` and `gemini-3-flash-preview` return
 * 404 for new users, so they are not used.
 */
export const DEFAULT_MODEL_CHAIN = ["gemini-3.5-flash", "gemini-3.5-flash-lite"] as const;
export const AI_MODEL_FALLBACKS = DEFAULT_MODEL_CHAIN.slice(1);
export const AI_MODEL_FALLBACK = DEFAULT_MODEL_CHAIN[0];

/** Fully-qualified chain from the environment, or the built-in default. */
export function resolveModelChain(): string[] {
  const configured = (process.env.AI_MODEL_CHAIN ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);

  const chain = [
    // Backward compatibility: GEMINI_MODEL is still the first choice.
    env.geminiModel,
    ...(configured.length > 0 ? configured : DEFAULT_MODEL_CHAIN),
  ].filter((name): name is string => Boolean(name));

  return chain.filter((name, index) => chain.indexOf(name) === index);
}

export interface GeminiImage {
  bytes: Uint8Array;
  mimeType: string;
}

export interface GeminiJsonResult {
  text: string;
  model: string;
  provider: "google";
  latencyMs: number;
}

export type AiFailureKind =
  | "quota"
  | "overloaded"
  | "timeout"
  | "not_found"
  | "invalid"
  | "auth"
  | "other";

export interface AiFailure {
  kind: AiFailureKind;
  status: number | null;
  retryAfterMs: number | null;
  message: string;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

/**
 * Reads the failure from an SDK error. A 400 or 401/403 is our mistake, never a
 * reason to try another model.
 */
export function classifyAiError(error: unknown): AiFailure {
  const message = errorMessage(error);
  const statusFromField =
    typeof (error as { status?: unknown })?.status === "number"
      ? ((error as { status: number }).status as number)
      : null;
  const status =
    statusFromField ?? Number(message.match(/\b(400|401|403|404|429|500|502|503|504)\b/)?.[1] ?? NaN);

  const retryMatch = message.match(/retry(?:Delay"?\s*[:=]\s*"?| in )([0-9.]+)\s*s/i);
  const retrySeconds = retryMatch ? Number(retryMatch[1]) : null;
  const retryAfterMs = Number.isFinite(retrySeconds) ? Math.ceil(retrySeconds! * 1000) : null;

  if (/per day|daily|rpd|per-day/i.test(message)) {
    // Daily quota: re-probe after about an hour, not after a minute.
    return { kind: "quota", status: 429, retryAfterMs: 3_600_000, message };
  }
  if (status === 429) return { kind: "quota", status, retryAfterMs: retryAfterMs ?? 60_000, message };
  if (status === 401 || status === 403) return { kind: "auth", status, retryAfterMs: null, message };
  if (status === 400) return { kind: "invalid", status, retryAfterMs: null, message };
  if (status === 404 || /not found|no longer available|not supported|unsupported model/i.test(message)) {
    return { kind: "not_found", status: 404, retryAfterMs: 3_600_000, message };
  }
  if (
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /overloaded|unavailable|internal error|high demand/i.test(message)
  ) {
    return { kind: "overloaded", status: status || 503, retryAfterMs: null, message };
  }
  if (/abort|timed? ?out|timeout|deadline/i.test(message)) {
    return { kind: "timeout", status: null, retryAfterMs: null, message };
  }
  return { kind: "other", status: Number.isFinite(status) ? status : null, retryAfterMs: null, message };
}

/** Transient problems get one retry inside the same model. */
export function isTransient(kind: AiFailureKind): boolean {
  return kind === "overloaded" || kind === "timeout" || kind === "quota" || kind === "other";
}

// --------------------------------------------------------------------- state
export interface BlockedModel {
  model: string;
  blockedUntil: number;
  lastError: string | null;
}

/** Where a blocked model is remembered. The database, so serverless shares it. */
export interface ModelStateStore {
  listBlocked(): Promise<Map<string, BlockedModel>>;
  block(model: string, blockedUntil: number, lastError: string): Promise<void>;
  note(model: string, lastError: string): Promise<void>;
  clear(model: string): Promise<void>;
}

async function adminClient() {
  const { getSupabaseAdmin } = await import("../supabase-admin");
  return getSupabaseAdmin();
}

export const databaseModelState: ModelStateStore = {
  async listBlocked() {
    const blocked = new Map<string, BlockedModel>();
    try {
      const admin = await adminClient();
      // Every row that has a block time is returned, even an expired one, so
      // the expired block can be cleared here and the model tried first again.
      const { data, error } = await admin
        .from("ai_model_state")
        .select("model, blocked_until, last_error")
        .not("blocked_until", "is", null);
      if (error) return blocked;
      for (const row of (data ?? []) as Array<{
        model: string;
        blocked_until: string;
        last_error: string | null;
      }>) {
        blocked.set(row.model, {
          model: row.model,
          blockedUntil: Date.parse(row.blocked_until),
          lastError: row.last_error,
        });
      }
    } catch {
      // A missing table must not stop AI calls; the chain just has no memory.
    }
    return blocked;
  },

  async block(model, blockedUntil, lastError) {
    try {
      const admin = await adminClient();
      await admin.from("ai_model_state").upsert({
        model,
        blocked_until: new Date(blockedUntil).toISOString(),
        last_error: lastError.slice(0, 500),
        updated_at: new Date().toISOString(),
      });
    } catch (error) {
      logger.warn("Could not record a blocked AI model", { message: sanitiseErrorMessage(error) });
    }
  },

  async note(model, lastError) {
    try {
      const admin = await adminClient();
      await admin.from("ai_model_state").upsert(
        {
          model,
          last_error: lastError.slice(0, 500),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "model", ignoreDuplicates: false },
      );
    } catch {
      // Never fail a request over bookkeeping.
    }
  },

  async clear(model) {
    try {
      const admin = await adminClient();
      await admin
        .from("ai_model_state")
        .update({ blocked_until: null, updated_at: new Date().toISOString() })
        .eq("model", model);
    } catch {
      // Ignore.
    }
  },
};

let stateStore: ModelStateStore = databaseModelState;

/** Test hook: the unit tests pass an in-memory store. */
export function setModelStateStore(store: ModelStateStore) {
  stateStore = store;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function backoffMs(attempt: number): number {
  const base = 350 * 2 ** attempt;
  return base + Math.floor(Math.random() * 250);
}

async function generateOnce(params: {
  apiKey: string;
  model: string;
  images: GeminiImage[];
  prompt: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
  timeoutMs: number;
}): Promise<string> {
  const client = new GoogleGenAI({ apiKey: params.apiKey });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs);

  try {
    const response = await client.models.generateContent({
      model: params.model,
      contents: [
        {
          role: "user",
          parts: [
            ...params.images.map((image) => ({
              inlineData: { mimeType: image.mimeType, data: toBase64(image.bytes) },
            })),
            { text: params.prompt },
          ],
        },
      ],
      config: {
        systemInstruction: params.systemInstruction,
        responseMimeType: "application/json",
        // The SDK types the schema as its own enum tree; our schemas use the same shape.
        responseSchema: params.responseSchema as never,
        temperature: 0.2,
        abortSignal: controller.signal,
      },
    });

    const text = response.text;
    if (!text) throw new AppError("INTERNAL_ERROR", "AI returned an empty response");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * One JSON answer from Gemini.
 *
 * - Models are tried in priority order. Blocked models are skipped.
 * - Only quota, 5xx, timeouts, overload and not-found move to the next model.
 * - A 400 or a 401/403 is returned as a clear error and recorded; the chain
 *   does not hide a bad request or a bad key behind another model.
 * - Blocked models return to first place automatically when the block expires.
 */
export async function generateJson(params: {
  images: GeminiImage[];
  prompt: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
}): Promise<GeminiJsonResult> {
  const apiKey = requireEnv("geminiApiKey");
  const chain = resolveModelChain();
  const deadline = Date.now() + TOTAL_BUDGET_MS;

  let blocked = new Map<string, BlockedModel>();
  try {
    blocked = await stateStore.listBlocked();
  } catch {
    blocked = new Map();
  }

  const now = Date.now();
  for (const [model, state] of blocked) {
    if (state.blockedUntil <= now) {
      blocked.delete(model);
      await stateStore.clear(model).catch(() => undefined);
    }
  }

  const available = chain.filter((model) => !blocked.has(model));
  const toTry = available.length > 0 ? available : chain;
  // When every model is blocked, the least-blocked waits the shortest: try the
  // first chain entry anyway so a stale block never takes AI down for good.
  let lastFailure: AiFailure | null = null;

  const attempted: string[] = [];

  for (let index = 0; index < toTry.length; index += 1) {
    const model = toTry[index]!;
    const modelsLeft = toTry.length - index;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const remaining = deadline - Date.now();
      if (remaining < 1_500) break;

      // Do not let one slow model eat the whole budget: give it its fair share
      // so the next model in the chain still gets a chance.
      const fairShare = Math.max(4_000, Math.floor(remaining / (modelsLeft * 2)));
      const started = Date.now();
      attempted.push(model);
      try {
        const text = await generateOnce({
          apiKey,
          model,
          images: params.images,
          prompt: params.prompt,
          systemInstruction: params.systemInstruction,
          responseSchema: params.responseSchema,
          timeoutMs: Math.min(ATTEMPT_TIMEOUT_MS, fairShare, remaining),
        });
        if (blocked.has(model)) await stateStore.clear(model).catch(() => undefined);
        return { text, model, provider: "google", latencyMs: Date.now() - started };
      } catch (error) {
        const failure = classifyAiError(error);
        lastFailure = failure;
        logger.warn("AI attempt failed", {
          model,
          attempt,
          kind: failure.kind,
          message: failure.message.slice(0, 200),
        });

        if (failure.kind === "invalid") {
          await stateStore.note(model, failure.message);
          throw new AppError(
            "VALIDATION_ERROR",
            "The AI service rejected this request. Check the photo and try again.",
          );
        }
        if (failure.kind === "auth") {
          await stateStore.note(model, failure.message);
          throw new AppError(
            "SERVICE_UNAVAILABLE",
            "The AI service is not configured correctly right now. The report was still saved.",
          );
        }
        if (failure.kind === "quota" || failure.kind === "not_found") {
          const until = Date.now() + (failure.retryAfterMs ?? 60_000);
          await stateStore.block(model, until, failure.message);
          break;
        }
        // A timeout usually means this model is simply too slow for the photo:
        // move on instead of spending a second attempt on it.
        if (failure.kind === "timeout") break;
        if (!isTransient(failure.kind)) break;
        if (attempt === 0) {
          const wait = Math.min(backoffMs(attempt), Math.max(0, deadline - Date.now() - 1_000));
          if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
        }
      }
    }
  }

  throw serviceUnavailable("AI is unavailable right now. Please try again.", {
    reason: lastFailure?.kind ?? "unknown",
    attempted,
  });
}
