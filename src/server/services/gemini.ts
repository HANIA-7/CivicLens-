import "server-only";
import { GoogleGenAI } from "@google/genai";
import { env, requireEnv } from "@/lib/env";
import { AppError, serviceUnavailable } from "../errors";
import { logger, sanitiseErrorMessage } from "../logger";
import { isRetryableAiError } from "./ai-parse";

const TOTAL_BUDGET_MS = 25_000;
const ATTEMPT_TIMEOUT_MS = 20_000;
/**
 * Tried in order after the configured model. `gemini-2.5-flash` is a stable
 * model on this project's key; the older alias returns 404 on the v1 API.
 */
export const AI_MODEL_FALLBACKS = [
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-2.5-flash",
] as const;
export const AI_MODEL_FALLBACK = AI_MODEL_FALLBACKS[0];

export interface GeminiImage {
  bytes: Uint8Array;
  mimeType: string;
}

export interface GeminiJsonResult {
  text: string;
  model: string;
  latencyMs: number;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

async function generateOnce(params: {
  apiKey: string;
  model: string;
  images: GeminiImage[];
  prompt: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
  abortTimeoutMs: number;
}) {
  const client = new GoogleGenAI({ apiKey: params.apiKey });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.abortTimeoutMs);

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
 * One JSON answer from Gemini with a 25 s budget, one retry on 429/5xx and a
 * model-name fallback. The provider stays behind this function so another
 * provider could be added later without touching the services.
 */
export async function generateJson(params: {
  images: GeminiImage[];
  prompt: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
}): Promise<GeminiJsonResult> {
  const apiKey = requireEnv("geminiApiKey");
  const models = [env.geminiModel, ...AI_MODEL_FALLBACKS].filter(
    (model, index, list): model is string => Boolean(model) && list.indexOf(model) === index,
  );

  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastError: unknown = null;

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const remaining = deadline - Date.now();
      if (remaining < 2_000) break;

      const started = Date.now();
      try {
        const text = await generateOnce({
          apiKey,
          model,
          images: params.images,
          prompt: params.prompt,
          systemInstruction: params.systemInstruction,
          responseSchema: params.responseSchema,
          abortTimeoutMs: Math.min(ATTEMPT_TIMEOUT_MS, remaining),
        });
        return { text, model, latencyMs: Date.now() - started };
      } catch (error) {
        lastError = error;
        logger.warn("Gemini attempt failed", {
          model,
          attempt,
          message: sanitiseErrorMessage(error),
        });
        const modelMissing = /not found|not supported|404|invalid model/i.test(
          sanitiseErrorMessage(error),
        );
        // A missing model name is not retryable; leave this model and try the
        // next fallback name.
        if (modelMissing) break;
        if (!isRetryableAiError(error)) break;
        if (Date.now() + 2_000 >= deadline) break;
      }
    }
  }

  throw serviceUnavailable("AI is unavailable right now. Please try again.", {
    reason: sanitiseErrorMessage(lastError),
  });
}
