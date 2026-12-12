"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Camera, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { PHOTO_FORMAT_MESSAGE } from "@/lib/constants";
import { formatFileSize, processImageFile } from "@/lib/image";
import { Button } from "@/components/ui/button";

export interface PhotoSelection {
  file: File;
  previewUrl: string;
  bytes: number;
  width: number;
  height: number;
}

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif";

/**
 * Two buttons on purpose: "Take photo" opens the camera and "Choose from
 * gallery" opens the picker. Both feed the same handler, the file is read at
 * once, and the inputs reset so the same photo can be chosen again.
 */
export function PhotoInput({
  value,
  onChange,
  disabled = false,
  title = "Photo",
  hint = "JPG, PNG or WebP. We shrink it before upload. Largest file 4 MB.",
  onProcessing,
  required = true,
}: {
  value: PhotoSelection | null;
  onChange: (value: PhotoSelection | null) => void;
  disabled?: boolean;
  title?: string;
  hint?: string;
  onProcessing?: (processing: boolean) => void;
  required?: boolean;
}) {
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const valueRef = useRef<PhotoSelection | null>(value);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(
    () => () => {
      if (valueRef.current?.previewUrl) URL.revokeObjectURL(valueRef.current.previewUrl);
    },
    [],
  );

  function setBusy(next: boolean) {
    setProcessing(next);
    onProcessing?.(next);
  }

  async function handleFile(file: File | null) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const processed = await processImageFile(file);
      const previewUrl = URL.createObjectURL(processed.file);
      if (valueRef.current?.previewUrl) URL.revokeObjectURL(valueRef.current.previewUrl);
      onChange({
        file: processed.file,
        previewUrl,
        bytes: processed.bytes,
        width: processed.width,
        height: processed.height,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : PHOTO_FORMAT_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  function onInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    // Reset first so choosing the same photo again still fires onChange.
    event.target.value = "";
    void handleFile(file);
  }

  function remove() {
    if (valueRef.current?.previewUrl) URL.revokeObjectURL(valueRef.current.previewUrl);
    setError(null);
    onChange(null);
  }

  return (
    <section className="flex flex-col gap-3" aria-labelledby="photo-input-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="photo-input-title" className="font-heading text-lg font-bold text-[var(--navy)]">
          {title}
          {required ? <span className="text-[var(--status-urgent)]"> *</span> : null}
        </h2>
        {value ? (
          <span className="text-xs font-medium text-[var(--muted-text)]">
            {formatFileSize(value.bytes)}
          </span>
        ) : null}
      </div>

      <input
        ref={cameraRef}
        type="file"
        accept={ACCEPT}
        capture="environment"
        className="sr-only"
        aria-hidden
        tabIndex={-1}
        onChange={onInputChange}
      />
      <input
        ref={galleryRef}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        aria-hidden
        tabIndex={-1}
        onChange={onInputChange}
      />

      {value ? (
        <div className="fade-in flex flex-col gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value.previewUrl}
            alt={`Preview of the photo you selected, ${formatFileSize(value.bytes)}`}
            className="max-h-80 w-full rounded-[20px] border border-[var(--border-strong)] object-cover"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => cameraRef.current?.click()}
              disabled={disabled || processing}
            >
              <Camera aria-hidden />
              Retake
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => galleryRef.current?.click()}
              disabled={disabled || processing}
            >
              <ImagePlus aria-hidden />
              Replace
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={remove}
              disabled={disabled || processing}
            >
              <Trash2 aria-hidden />
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-[20px] border-2 border-dashed border-[var(--border-strong)] bg-white p-5">
          <p className="text-base text-[var(--muted-text)]">
            Take a clear photo in daylight. A wider photo that shows the place helps.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              onClick={() => cameraRef.current?.click()}
              disabled={disabled || processing}
              className="w-full sm:w-auto"
            >
              {processing ? <Loader2 className="animate-spin" aria-hidden /> : <Camera aria-hidden />}
              Take photo
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => galleryRef.current?.click()}
              disabled={disabled || processing}
              className="w-full sm:w-auto"
            >
              <ImagePlus aria-hidden />
              Choose from gallery
            </Button>
          </div>
          <p className="text-xs text-[var(--muted-text)]">{hint}</p>
        </div>
      )}

      <div aria-live="polite" className="min-h-5">
        {processing ? (
          <p className="flex items-center gap-2 text-sm font-medium text-[var(--slate)]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Preparing your photo…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="flex items-start gap-2 text-sm font-medium text-[var(--status-urgent)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}
