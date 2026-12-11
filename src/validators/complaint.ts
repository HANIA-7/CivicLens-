import { z } from "zod";
import { categorySchema, latitudeSchema, longitudeSchema, severitySchema } from "./common";

export const complaintInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(120, "Title must be at most 120 characters"),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(2000, "Description must be at most 2000 characters"),
  category: categorySchema.default("other"),
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  address_text: z.string().trim().max(300, "Address is too long").optional(),
});

export type ComplaintInput = z.infer<typeof complaintInputSchema>;

/** Parses a multipart form body. Numbers arrive as strings. */
export const complaintFormSchema = complaintInputSchema.extend({}).transform((value) => value);

export const complaintUpdateSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Title must be at least 3 characters")
      .max(120, "Title must be at most 120 characters")
      .optional(),
    description: z
      .string()
      .trim()
      .min(10, "Description must be at least 10 characters")
      .max(2000, "Description must be at most 2000 characters")
      .optional(),
  })
  .refine((value) => value.title !== undefined || value.description !== undefined, {
    message: "Nothing to update",
  });

export const statusChangeSchema = z.object({
  status: z.enum(["submitted", "under_review", "in_progress", "resolved", "rejected"]),
  remarks: z.string().trim().max(1000, "Remarks are too long").optional(),
});

export const priorityOverrideSchema = z.object({
  priority_score: z.number().int().min(0).max(100).optional(),
  severity: severitySchema.optional(),
  remarks: z.string().trim().max(500).optional(),
});

export const nearbyQuerySchema = z.object({
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  radius: z.coerce.number().int().min(10).max(5000).default(1000),
  category: categorySchema.optional(),
  status: z.enum(["submitted", "under_review", "in_progress", "resolved", "rejected"]).optional(),
});

export const hotspotQuerySchema = z.object({
  min_reports: z.coerce.number().int().min(2).max(50).default(3),
  radius: z.coerce.number().int().min(50).max(2000).default(300),
  days: z.coerce.number().int().min(1).max(365).default(90),
});

export const mapQuerySchema = z.object({
  status: z.enum(["submitted", "under_review", "in_progress", "resolved", "rejected"]).optional(),
  category: categorySchema.optional(),
  days: z.coerce.number().int().min(1).max(365).optional(),
});
