import { z } from "zod";
import { categorySchema } from "./common";

/** POST /api/ai/prefill response. Only what the photo shows. */
export const prefillResponseSchema = z.object({
  title: z.string().trim().min(3, "Title is too short").max(120, "Title is too long"),
  description: z
    .string()
    .trim()
    .min(10, "Description is too short")
    .max(2000, "Description is too long"),
  category: categorySchema,
  confidence: z.number().min(0).max(1),
  is_civic_issue: z.boolean(),
});

export type PrefillResponse = z.infer<typeof prefillResponseSchema>;

/** Minutes a prefill result stays editable; the user owns the final text. */
export const prefillRequestSchema = z
  .object({
    hint: z.string().trim().max(300).optional(),
  })
  .optional();

/** Admin after-photo check. `inconclusive` and `unclear` are always allowed. */
export const resolutionResponseSchema = z.object({
  same_location: z.enum(["same", "different", "unclear"]),
  assessment: z.enum(["likely_resolved", "partially_resolved", "still_visible", "inconclusive"]),
  reason: z.string().trim().min(3, "Reason is too short").max(600, "Reason is too long"),
  confidence: z.number().min(0).max(1),
});

export type ResolutionResponse = z.infer<typeof resolutionResponseSchema>;

export const resolutionDecisionSchema = z.object({
  checkId: z.string().uuid("Choose a valid after-photo check"),
  decision: z.enum(["confirmed_resolved", "not_resolved"]),
  note: z.string().trim().max(500, "Note is too long").optional(),
});

/** Clamp long model text before strict validation, so a good answer is not lost. */
export function normalisePrefill(input: unknown): unknown {
  if (!input || typeof input !== "object") return input;
  const record = input as Record<string, unknown>;
  const title = typeof record.title === "string" ? record.title.trim().slice(0, 120) : record.title;
  const description =
    typeof record.description === "string"
      ? record.description.trim().slice(0, 2000)
      : record.description;
  return { ...record, title, description };
}
