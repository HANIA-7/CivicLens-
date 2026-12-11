"use client";

const MAX_EDGE = 1600;
const MAX_BYTES = 2 * 1024 * 1024;

/** Resizes in the browser so uploads stay small. Returns the original when no resize is needed. */
export async function resizeImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose a photo (JPEG, PNG or WebP).");
  }

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This photo could not be read. Please choose another one.");
  });

  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return file;
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const targetType = file.type === "image/png" ? "image/png" : "image/jpeg";
  let blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, targetType === "image/png" ? "image/png" : "image/jpeg", 0.85),
  );

  if (blob && blob.size > MAX_BYTES && targetType !== "image/jpeg") {
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
  }

  if (!blob || blob.size >= file.size) return file;

  const extension = blob.type === "image/png" ? "png" : "jpg";
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + `.${extension}`, {
    type: blob.type,
    lastModified: Date.now(),
  });
}
