import { z } from "zod";
import { categorySchema, severitySchema } from "./common";
import { phoneSchema } from "./phone";

export const registerSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(80, "Name must be at most 80 characters"),
    email: z.string().trim().toLowerCase().email("Enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(72, "Password must be at most 72 characters"),
    confirm_password: z.string(),
  })
  .refine((value) => value.password === value.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(80, "Name must be at most 80 characters");

/** The profile page: a name is required, the phone number is optional. */
export const profileUpdateSchema = z.object({
  full_name: fullNameSchema,
  // An empty field means "leave the number as it is".
  phone: phoneSchema.or(z.literal("")).optional(),
});

/** Any single profile field the server accepts on its own (the report wizard). */
export const profilePatchSchema = z
  .object({
    full_name: fullNameSchema.optional(),
    phone: phoneSchema.optional(),
  })
  .refine((value) => value.full_name !== undefined || value.phone !== undefined, {
    message: "Nothing to update",
  });

export const phoneUpdateSchema = z.object({ phone: phoneSchema });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

const inferredNotesSchema = z
  .object({
    possible_causes: z.array(z.string().max(200)).max(6).default([]),
    affected_area: z.string().max(200).nullish(),
    safety_concern: z.string().max(300).nullish(),
    time_sensitivity: z.string().max(200).nullish(),
  })
  .default({
    possible_causes: [],
    affected_area: null,
    safety_concern: null,
    time_sensitivity: null,
  });

const verifyNotesSchema = z
  .object({
    check_on_site: z.array(z.string().max(200)).max(8).default([]),
    suggested_department: z.string().max(120).nullish(),
  })
  .default({ check_on_site: [], suggested_department: null });

/** Validates the JSON that Gemini returns. Strict: never fill missing values. */
export const aiAnalysisSchema = z.object({
  predicted_category: categorySchema,
  summary: z.string().trim().min(10).max(300),
  evidence_description: z.string().trim().min(5).max(1200),
  inferred_notes: inferredNotesSchema,
  suggested_severity: severitySchema,
  severity_reason: z.string().trim().min(5).max(600),
  confidence_score: z.number().min(0).max(1),
  verify_notes: verifyNotesSchema,
});

export const aiRequestSchema = z.object({
  complaintId: z.string().uuid().optional(),
});

export type AiAnalysisResult = z.infer<typeof aiAnalysisSchema>;
