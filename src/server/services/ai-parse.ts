import { AppError } from "../errors";
import { aiAnalysisSchema, type AiAnalysisResult } from "@/validators/auth";

/** Parses and validates the model's JSON. Never fills in missing values. */
export function parseAnalysisResponse(raw: string): AiAnalysisResult {
  const text = (raw ?? "").trim();
  if (!text) throw new AppError("INTERNAL_ERROR", "AI returned an empty response");

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new AppError("INTERNAL_ERROR", "AI returned an unreadable response");
    try {
      parsed = JSON.parse(match[0]);
    } catch {
      throw new AppError("INTERNAL_ERROR", "AI returned an unreadable response");
    }
  }

  const result = aiAnalysisSchema.safeParse(parsed);
  if (!result.success) {
    throw new AppError("INTERNAL_ERROR", "AI returned an incomplete response", {
      issues: result.error.issues.map((issue) => issue.path.join(".")),
    });
  }
  return result.data;
}

export function isRetryableAiError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /\b(429|500|502|503|504)\b|rate|quota|unavailable|overloaded|timeout|deadline/i.test(message);
}
