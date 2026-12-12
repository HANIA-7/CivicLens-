import { z } from "zod";
import { uuidSchema } from "./common";

export const notificationPatchSchema = z
  .object({
    ids: z.array(uuidSchema).min(1).max(50).optional(),
    all: z.boolean().optional(),
  })
  .refine((value) => value.all === true || (value.ids?.length ?? 0) > 0, {
    message: "Send ids or all: true",
  });

export type NotificationPatchInput = z.infer<typeof notificationPatchSchema>;
