import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/constants";
import { AppError, badRequest } from "../errors";

export interface DetectedImage {
  mime: "image/jpeg" | "image/png" | "image/webp";
  extension: "jpg" | "png" | "webp";
}

/** Detects the real file type from magic bytes. Never trusts the client mime. */
export function detectImageType(bytes: Uint8Array): DetectedImage | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", extension: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((byte, index) => bytes[index] === byte)) {
    return { mime: "image/png", extension: "png" };
  }

  // WEBP: "RIFF" .... "WEBP"
  const riff = [0x52, 0x49, 0x46, 0x46];
  const webp = [0x57, 0x45, 0x42, 0x50];
  if (
    riff.every((byte, index) => bytes[index] === byte) &&
    webp.every((byte, index) => bytes[8 + index] === byte)
  ) {
    return { mime: "image/webp", extension: "webp" };
  }

  return null;
}

export function validateImageFile(params: {
  size: number;
  bytes: Uint8Array;
}): DetectedImage {
  if (params.size === 0) throw badRequest("The photo is empty");
  if (params.size > MAX_IMAGE_BYTES) {
    throw new AppError("PAYLOAD_TOO_LARGE", "The photo must be 4 MB or smaller");
  }

  const detected = detectImageType(params.bytes);
  if (!detected) {
    throw new AppError(
      "UNSUPPORTED_MEDIA_TYPE",
      `The photo must be one of: ${ALLOWED_IMAGE_TYPES.join(", ")}`,
    );
  }
  return detected;
}
