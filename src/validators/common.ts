import { z } from "zod";
import {
  CATEGORIES,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  SEVERITIES,
  STATUSES,
} from "@/lib/constants";

export const categorySchema = z.enum(CATEGORIES);
export const statusSchema = z.enum(STATUSES);
export const severitySchema = z.enum(SEVERITIES);
export const uuidSchema = z.string().uuid("Must be a valid id");

export const latitudeSchema = z
  .number({ message: "Latitude is required" })
  .finite()
  .min(-90, "Latitude must be between -90 and 90")
  .max(90, "Latitude must be between -90 and 90");

export const longitudeSchema = z
  .number({ message: "Longitude is required" })
  .finite()
  .min(-180, "Longitude must be between -180 and 180")
  .max(180, "Longitude must be between -180 and 180");

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const dateSchema = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Must be an ISO date");

/** "minLng,minLat,maxLng,maxLat" */
export const bboxSchema = z
  .string()
  .transform((value, ctx) => {
    const parts = value.split(",").map((part) => Number(part.trim()));
    if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) {
      ctx.addIssue({ code: "custom", message: "bbox must be minLng,minLat,maxLng,maxLat" });
      return z.NEVER;
    }
    const [minLng, minLat, maxLng, maxLat] = parts as [number, number, number, number];
    if (minLng < -180 || maxLng > 180 || minLat < -90 || maxLat > 90) {
      ctx.addIssue({ code: "custom", message: "bbox values are out of range" });
      return z.NEVER;
    }
    if (minLng >= maxLng || minLat >= maxLat) {
      ctx.addIssue({ code: "custom", message: "bbox min values must be smaller than max values" });
      return z.NEVER;
    }
    return [minLng, minLat, maxLng, maxLat] as [number, number, number, number];
  })
  .optional();

export const complaintFilterSchema = z.object({
  status: statusSchema.optional(),
  category: categorySchema.optional(),
  severity: severitySchema.optional(),
  q: z.string().trim().min(1).max(120).optional(),
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  bbox: bboxSchema,
  sort: z.enum(["newest", "oldest", "priority", "severity"]).default("newest"),
});

export type ComplaintFilters = z.infer<typeof complaintFilterSchema>;
export type Pagination = z.infer<typeof paginationSchema>;
