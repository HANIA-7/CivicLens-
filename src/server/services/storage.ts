import "server-only";
import { randomUUID } from "node:crypto";
import { SIGNED_URL_TTL_SECONDS } from "@/lib/constants";
import { logger } from "../logger";
import { getSupabaseAdmin } from "../supabase-admin";
import { AppError, serviceUnavailable } from "../errors";

export const BUCKET = "complaint-images";

export function buildImagePath(userId: string, complaintId: string, extension: string) {
  return `${userId}/${complaintId}/${randomUUID()}.${extension}`;
}

export async function uploadComplaintImage(params: {
  path: string;
  bytes: Uint8Array;
  contentType: string;
}): Promise<void> {
  const admin = getSupabaseAdmin();
  const { error } = await admin.storage.from(BUCKET).upload(params.path, params.bytes, {
    contentType: params.contentType,
    upsert: false,
    cacheControl: "3600",
  });

  if (error) {
    logger.error("Image upload failed", { message: error.message });
    throw serviceUnavailable("Could not store the photo. Please try again.", {
      reason: error.message,
    });
  }
}

export async function deleteComplaintImage(path: string): Promise<void> {
  const admin = getSupabaseAdmin();
  const { error } = await admin.storage.from(BUCKET).remove([path]);
  if (error) logger.warn("Image cleanup failed", { message: error.message });
}

export async function createSignedImageUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
  if (error) {
    logger.warn("Could not sign image url", { message: error.message });
    return null;
  }
  return data?.signedUrl ?? null;
}

export async function downloadComplaintImage(path: string): Promise<Uint8Array> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.storage.from(BUCKET).download(path);
  if (error || !data) {
    throw new AppError("NOT_FOUND", "The photo for this report could not be loaded", {
      reason: error?.message,
    });
  }
  const buffer = await data.arrayBuffer();
  return new Uint8Array(buffer);
}
