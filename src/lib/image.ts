"use client";

import {
  CLIENT_IMAGE_MAX_EDGE,
  CLIENT_IMAGE_TARGET_BYTES,
  PHOTO_FORMAT_MESSAGE,
} from "@/lib/constants";

export interface ProcessedImage {
  file: File;
  width: number;
  height: number;
  bytes: number;
  wasResized: boolean;
}

const ACCEPTED_INPUT =
  /^image\/(jpeg|jpg|png|webp|heic|heif)$/i;
const ACCEPTED_EXTENSION = /\.(jpe?g|png|webp|heic|heif)$/i;

async function decodeWithBitmap(file: File): Promise<ImageBitmap | null> {
  if (typeof createImageBitmap !== "function") return null;
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    try {
      return await createImageBitmap(file);
    } catch {
      return null;
    }
  }
}

async function decodeWithImage(file: File): Promise<HTMLImageElement | null> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("decode failed"));
    });
    return image;
  } catch {
    return null;
  } finally {
    // The element keeps its own decoded data; the object URL is no longer needed.
    URL.revokeObjectURL(url);
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/**
 * Decodes a phone photo, shrinks it to a 1600 px longest edge and exports JPEG,
 * lowering the quality until the file is under 2 MB. HEIC is accepted when the
 * browser can decode it; otherwise the caller shows a friendly message.
 */
export async function processImageFile(file: File): Promise<ProcessedImage> {
  const typeOk = ACCEPTED_INPUT.test(file.type) || (file.type === "" && ACCEPTED_EXTENSION.test(file.name));
  if (!typeOk) throw new Error(PHOTO_FORMAT_MESSAGE);

  const bitmap = await decodeWithBitmap(file);
  let width = bitmap?.width ?? 0;
  let height = bitmap?.height ?? 0;
  let source: CanvasImageSource | null = bitmap;

  if (!bitmap) {
    const image = await decodeWithImage(file);
    if (!image) throw new Error(PHOTO_FORMAT_MESSAGE);
    source = image;
    width = image.naturalWidth || image.width;
    height = image.naturalHeight || image.height;
  }

  if (!source || width === 0 || height === 0) throw new Error(PHOTO_FORMAT_MESSAGE);

  const scale = Math.min(1, CLIENT_IMAGE_MAX_EDGE / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap?.close();
    throw new Error(PHOTO_FORMAT_MESSAGE);
  }

  // White background keeps transparent PNGs readable as JPEG.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, targetWidth, targetHeight);
  context.drawImage(source, 0, 0, targetWidth, targetHeight);
  bitmap?.close();

  let blob: Blob | null = null;
  for (const quality of [0.85, 0.78, 0.7, 0.62, 0.55]) {
    blob = await canvasToBlob(canvas, quality);
    if (blob && blob.size <= CLIENT_IMAGE_TARGET_BYTES) break;
  }

  if (!blob) throw new Error("This photo could not be prepared. Please choose another one.");
  if (blob.size > CLIENT_IMAGE_TARGET_BYTES) {
    throw new Error("This photo is still too large after resizing. Please choose a smaller one.");
  }

  const name = file.name.replace(/\.[^.]+$/, "") || "photo";
  return {
    file: new File([blob], `${name}.jpg`, { type: "image/jpeg", lastModified: Date.now() }),
    width: targetWidth,
    height: targetHeight,
    bytes: blob.size,
    wasResized: scale < 1 || blob.size !== file.size,
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
