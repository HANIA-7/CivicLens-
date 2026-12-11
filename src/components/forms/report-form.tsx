"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Crosshair, Loader2, MapPin } from "lucide-react";
import { CATEGORIES, CATEGORY_LABELS, DEFAULT_MAP_CENTER, MAX_IMAGE_BYTES } from "@/lib/constants";
import { resizeImage } from "@/lib/image";
import { api, ApiClientError } from "@/services/api-client";
import { complaintInputSchema } from "@/validators/complaint";
import type { Complaint } from "@/types";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { MapView } from "@/components/maps/map-view";

interface FieldErrors {
  [key: string]: string | undefined;
}

export function ReportForm() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>("other");
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState<{ lng: number; lat: number } | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<Complaint | null>(null);

  function handlePhoto(file: File | null) {
    if (!file) return;
    setError(null);
    resizeImage(file)
      .then((resized) => {
        if (resized.size > MAX_IMAGE_BYTES) {
          setError("The photo is still larger than 2 MB after resizing. Please choose another one.");
          return;
        }
        setPhoto(resized);
        setPreview(URL.createObjectURL(resized));
      })
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : "Could not read that photo.");
      });
  }

  function useMyLocation() {
    setError(null);
    if (!("geolocation" in navigator)) {
      setError("This browser cannot read your location. Choose the spot on the map instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ lng: position.coords.longitude, lat: position.coords.latitude });
        setLocating(false);
      },
      () => {
        setLocating(false);
        setError("We could not get your location. Choose the spot on the map instead.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const parsed = complaintInputSchema.safeParse({
      title,
      description,
      category,
      latitude: coords?.lat,
      longitude: coords?.lng,
      address_text: address.trim() || undefined,
    });

    if (!parsed.success) {
      const errors: FieldErrors = {};
      for (const issue of parsed.error.issues) errors[issue.path.join(".")] = issue.message;
      setFieldErrors(errors);
      setError("Please fix the highlighted fields.");
      return;
    }

    if (!photo) {
      setError("A photo is required.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("title", parsed.data.title);
      formData.append("description", parsed.data.description);
      formData.append("category", parsed.data.category);
      formData.append("latitude", String(parsed.data.latitude));
      formData.append("longitude", String(parsed.data.longitude));
      if (parsed.data.address_text) formData.append("address_text", parsed.data.address_text);
      formData.append("photo", photo);

      const complaint = await api.upload<Complaint>("/api/complaints", formData);
      setSuccess(complaint);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "The report could not be saved. Your details are still here — please retry.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Report saved</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-sm text-[var(--body-text)]">
            “{success.title}” was saved on {formatDate(success.created_at)}.
          </p>
          <p className="text-sm text-[var(--muted-text)]">
            The AI check and the duplicate check start on the report page. You can also skip them.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => router.push(`/complaints/${success.id}`)}>Open the report</Button>
            <Button variant="outline" onClick={() => router.push("/complaints")}>
              My reports
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
      <Card>
        <CardHeader>
          <CardTitle>Photo</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className="sr-only"
            id="photo"
            onChange={(event) => handlePhoto(event.target.files?.[0] ?? null)}
          />
          {preview ? (
            <div className="flex flex-col gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview}
                alt="Preview of the photo you selected"
                className="max-h-72 w-full rounded-2xl object-cover"
              />
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                  Change photo
                </Button>
                <span className="self-center text-xs text-[var(--muted-text)]">
                  {(photo!.size / 1024).toFixed(0)} KB
                </span>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[var(--slate-blue)]/50 bg-white px-4 py-10 text-sm text-[var(--slate-ink)] hover:bg-[var(--pale-mist)]/30"
            >
              <Camera className="h-6 w-6" aria-hidden />
              Take a photo or choose a file
              <span className="text-xs text-[var(--muted-text)]">JPEG, PNG or WebP. We shrink it before upload.</span>
            </button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>What is the problem?</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              value={title}
              maxLength={120}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Deep pothole near the school gate"
            />
            <FieldError>{fieldErrors.title}</FieldError>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">Description *</Label>
            <Textarea
              id="description"
              value={description}
              maxLength={2000}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What do you see? How long has it been there?"
            />
            <FieldError>{fieldErrors.description}</FieldError>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="category">Category</Label>
            <Select id="category" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="other">Not sure</option>
              {CATEGORIES.filter((value) => value !== "other").map((value) => (
                <option key={value} value={value}>
                  {CATEGORY_LABELS[value]}
                </option>
              ))}
            </Select>
            <p className="text-xs text-[var(--muted-text)]">
              Not sure? Choose “Not sure” and the AI suggestion will help.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="address">Address or landmark (optional)</Label>
            <Input
              id="address"
              value={address}
              maxLength={300}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="Opposite the bus stop, 3rd cross"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Where is it?</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={useMyLocation} disabled={locating}>
              {locating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Crosshair className="h-4 w-4" aria-hidden />}
              {locating ? "Finding you…" : "Use my current location"}
            </Button>
            <span className="flex items-center gap-1 text-xs text-[var(--muted-text)]">
              <MapPin className="h-3.5 w-3.5" aria-hidden />
              {coords
                ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`
                : "No location selected yet"}
            </span>
          </div>
          <MapView
            items={[]}
            pickMode
            onPick={(position) => setCoords(position)}
            markerPosition={coords}
            focus={coords ? [coords.lng, coords.lat] : DEFAULT_MAP_CENTER}
            className="h-[320px]"
          />
          <FieldError>{fieldErrors.latitude ?? fieldErrors.longitude}</FieldError>
        </CardContent>
      </Card>

      {error ? (
        <p role="alert" className="rounded-2xl border border-[var(--critical)]/30 bg-[var(--critical)]/5 px-4 py-3 text-sm font-medium text-[var(--critical)]">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={submitting}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
          {submitting ? "Saving report…" : "Submit report"}
        </Button>
        <p className="text-xs text-[var(--muted-text)]">
          Your report stays in CivicLens. It is not sent to any government office.
        </p>
      </div>
    </form>
  );
}
