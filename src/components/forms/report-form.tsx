"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crosshair,
  Loader2,
  MapPin,
  Phone,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import {
  CATEGORIES,
  CATEGORY_DESCRIPTIONS,
  CATEGORY_LABELS,
  DEFAULT_MAP_CENTER,
  type Category,
} from "@/lib/constants";
import { api, ApiClientError } from "@/services/api-client";
import { complaintInputSchema } from "@/validators/complaint";
import { phoneNationalSchema } from "@/validators/phone";
import type { Complaint } from "@/types";
import { formatDate, formatRelative, cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/badge";
import { MapView } from "@/components/maps/map-view";
import { PhotoInput, type PhotoSelection } from "@/components/forms/photo-input";
import { MeTooButton } from "@/components/complaints/me-too-button";
import { VisibilityNotice } from "@/components/forms/visibility-notice";
import { reverseGeocode } from "@/lib/geocode";

type Step = 1 | 2 | 3;

interface PrefillResult {
  title: string;
  description: string;
  category: Category;
  confidence: number;
  looksUnrelated: boolean;
}

interface SimilarReport {
  id: string;
  title: string;
  category: Category;
  status: string;
  created_at: string;
  distance_m: number;
  supporters_count: number;
  supported: boolean;
}

const DRAFT_KEY = "civiclens-report-draft";

interface Draft {
  step: Step;
  title: string;
  description: string;
  category: Category;
  address: string;
  coords: { lng: number; lat: number } | null;
}

function readDraft(): Draft | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Draft>;
    if (typeof parsed.title !== "string") return null;
    return {
      step: parsed.step === 2 || parsed.step === 3 ? parsed.step : 1,
      title: parsed.title.slice(0, 120),
      description: (parsed.description ?? "").slice(0, 2000),
      category: CATEGORIES.includes(parsed.category as Category)
        ? (parsed.category as Category)
        : "other",
      address: (parsed.address ?? "").slice(0, 300),
      coords:
        parsed.coords &&
        Number.isFinite(parsed.coords.lat) &&
        Number.isFinite(parsed.coords.lng)
          ? parsed.coords
          : null,
    };
  } catch {
    return null;
  }
}

const STEPS: Array<{ step: Step; label: string }> = [
  { step: 1, label: "Photo" },
  { step: 2, label: "Details" },
  { step: 3, label: "Place" },
];

export function ReportForm({ hasPhone = false }: { hasPhone?: boolean }) {
  const router = useRouter();

  const [step, setStep] = useState<Step>(1);

  // The report needs a contact number on the profile. It is a number the user
  // typed; CivicLens does not verify it by OTP.
  const [phoneKnown, setPhoneKnown] = useState(hasPhone);
  const [phoneDigits, setPhoneDigits] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [savingPhone, setSavingPhone] = useState(false);
  const [photo, setPhoto] = useState<PhotoSelection | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<Category>("other");
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState<{ lng: number; lat: number } | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeNote, setGeocodeNote] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<Complaint | null>(null);

  const [aiStatus, setAiStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [aiUnrelated, setAiUnrelated] = useState(false);

  const [similar, setSimilar] = useState<SimilarReport[]>([]);
  const [similarStatus, setSimilarStatus] = useState<"idle" | "loading" | "error">("idle");
  const [similarError, setSimilarError] = useState<string | null>(null);

  const touchedRef = useRef({ title: false, description: false, category: false });
  const autoAddressRef = useRef(false);
  const prefillControllerRef = useRef<AbortController | null>(null);
  const prefillForRef = useRef<string | null>(null);
  const idempotencyRef = useRef<string | null>(null);
  const restoredRef = useRef(false);

  // Restore the text draft once. The photo has to be chosen again after a reload.
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    const draft = readDraft();
    if (!draft) return;
    const timer = window.setTimeout(() => {
      setTitle(draft.title);
      setDescription(draft.description);
      setCategory(draft.category);
      setAddress(draft.address);
      setCoords(draft.coords);
      setStep(draft.step);
      touchedRef.current = {
        title: draft.title.length > 0,
        description: draft.description.length > 0,
        category: draft.category !== "other",
      };
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({ step, title, description, category, address, coords } satisfies Draft),
        );
      } catch {
        // A full or blocked storage must not break the form.
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [step, title, description, category, address, coords]);

  const runPrefill = useCallback(async (selection: PhotoSelection) => {
    if (prefillForRef.current === selection.previewUrl) return;
    prefillForRef.current = selection.previewUrl;
    prefillControllerRef.current?.abort();
    const controller = new AbortController();
    prefillControllerRef.current = controller;

    setAiStatus("loading");
    setAiMessage(null);
    setAiUnrelated(false);

    const formData = new FormData();
    formData.append("photo", selection.file);

    try {
      const result = await api.request<PrefillResult>("/api/ai/prefill", {
        method: "POST",
        formData,
        timeoutMs: 30_000,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      if (!touchedRef.current.title) setTitle(result.title);
      if (!touchedRef.current.description) setDescription(result.description);
      if (!touchedRef.current.category) setCategory(result.category);

      setAiUnrelated(result.looksUnrelated);
      setAiMessage(
        result.looksUnrelated
          ? "The photo may not show a civic issue. Please check the details."
          : "AI suggested these words from your photo. Please check and edit them.",
      );
      setAiStatus("done");
    } catch (caught) {
      if (controller.signal.aborted) return;
      prefillForRef.current = null;
      setAiStatus("error");
      setAiMessage(
        caught instanceof ApiClientError && caught.status === 429
          ? caught.message
          : "AI could not read this photo. Please type the details — submit still works.",
      );
    }
  }, []);

  const handlePhotoChange = useCallback(
    (next: PhotoSelection | null) => {
      setPhoto(next);
      if (next) {
        void runPrefill(next);
        return;
      }
      prefillForRef.current = null;
      setAiStatus("idle");
      setAiMessage(null);
      setAiUnrelated(false);
    },
    [runPrefill],
  );

  const nearbyCategory = category;
  const nearbyLng = coords?.lng;
  const nearbyLat = coords?.lat;

  useEffect(() => {
    if (step !== 3 || nearbyLng === undefined || nearbyLat === undefined) {
      const reset = window.setTimeout(() => {
        setSimilar([]);
        setSimilarStatus("idle");
      }, 0);
      return () => window.clearTimeout(reset);
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSimilarStatus("loading");
      setSimilarError(null);
      try {
        const result = await api.get<SimilarReport[]>(
          `/api/complaints/similar?latitude=${nearbyLat}&longitude=${nearbyLng}&category=${nearbyCategory}`,
        );
        if (!controller.signal.aborted) {
          setSimilar(result);
          setSimilarStatus("idle");
        }
      } catch (caught) {
        if (controller.signal.aborted) return;
        setSimilarStatus("error");
        setSimilarError(
          caught instanceof ApiClientError
            ? caught.message
            : "Could not check nearby reports. You can still submit.",
        );
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [step, nearbyLat, nearbyLng, nearbyCategory]);

  function pickPosition(position: { lng: number; lat: number }) {
    setCoords(position);
    setGeocodeNote(null);
    setGeocoding(true);
    void reverseGeocode(position.lng, position.lat).then((result) => {
      setGeocoding(false);
      if (result.address) {
        setAddress((current) => {
          if (current.length > 0 && !autoAddressRef.current) return current;
          autoAddressRef.current = true;
          return result.address ?? current;
        });
        setGeocodeNote(null);
      } else {
        setGeocodeNote(result.error);
      }
    });
  }

  function useMyLocation() {
    setError(null);
    if (!("geolocation" in navigator)) {
      setError("This browser cannot read your location. Tap the map instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        pickPosition({ lng: position.coords.longitude, lat: position.coords.latitude });
      },
      () => {
        setLocating(false);
        setError("We could not get your location. Tap the map to place the pin.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  function validateAll() {
    const parsed = complaintInputSchema.safeParse({
      title,
      description,
      category,
      latitude: coords?.lat,
      longitude: coords?.lng,
      address_text: address.trim() || undefined,
    });
    if (parsed.success) return parsed.data;
    const errors: Record<string, string | undefined> = {};
    for (const issue of parsed.error.issues) errors[issue.path.join(".")] = issue.message;
    setFieldErrors(errors);
    return null;
  }

  /** Saves the typed number to the profile. Nothing is marked verified. */
  async function savePhone(): Promise<boolean> {
    setPhoneError(null);
    const parsed = phoneNationalSchema.safeParse(phoneDigits);
    if (!parsed.success) {
      setPhoneError(parsed.error.issues[0]?.message ?? "Enter a valid mobile number.");
      return false;
    }
    setSavingPhone(true);
    try {
      await api.patch("/api/profile", { phone: parsed.data });
      setPhoneKnown(true);
      return true;
    } catch (caught) {
      setPhoneError(
        caught instanceof ApiClientError
          ? caught.message
          : "Could not save your number. Please try again.",
      );
      return false;
    } finally {
      setSavingPhone(false);
    }
  }

  async function goNext() {
    setError(null);
    if (step === 1) {
      if (!photo) {
        setError("Add a photo before you continue.");
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      const parsed = complaintInputSchema
        .pick({ title: true, description: true, category: true })
        .safeParse({ title, description, category });
      if (!parsed.success) {
        const errors: Record<string, string | undefined> = {};
        for (const issue of parsed.error.issues) errors[issue.path.join(".")] = issue.message;
        setFieldErrors(errors);
        setError("Please check the title and description.");
        return;
      }
      if (!phoneKnown) {
        const saved = await savePhone();
        if (!saved) {
          setError("Please check your mobile number.");
          return;
        }
      }
      setFieldErrors({});
      setStep(3);
    }
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const parsed = validateAll();
    if (!parsed) {
      setError("Please check the highlighted fields.");
      return;
    }
    if (!photo) {
      setError("A photo is required.");
      setStep(1);
      return;
    }
    if (!phoneKnown) {
      setError("Add your mobile number before you send the report.");
      setStep(2);
      return;
    }
    if (submitting) return;

    if (!idempotencyRef.current) idempotencyRef.current = crypto.randomUUID();
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("idempotency_key", idempotencyRef.current);
      formData.append("title", parsed.title);
      formData.append("description", parsed.description);
      formData.append("category", parsed.category);
      formData.append("latitude", String(parsed.latitude));
      formData.append("longitude", String(parsed.longitude));
      if (parsed.address_text) formData.append("address_text", parsed.address_text);
      formData.append("photo", photo.file);

      const complaint = await api.upload<Complaint>("/api/complaints", formData);
      try {
        window.sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        // Ignore blocked storage.
      }
      setSuccess(complaint);
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.code === "PHONE_REQUIRED") {
        setPhoneKnown(false);
        setStep(2);
        setError(caught.message);
      } else {
        setError(
          caught instanceof ApiClientError
            ? caught.message
            : "The report could not be saved. Your details are still here — please retry.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="slide-up flex flex-col gap-5 rounded-[20px] border border-[var(--border-strong)] bg-white p-6">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-[#E3F4E9] text-[var(--status-fixed)]">
          <Check className="h-7 w-7" aria-hidden />
        </span>
        <div>
          <h2 className="font-heading text-2xl font-bold">Report saved</h2>
          <p className="mt-1 text-base text-[var(--muted-text)]">
            “{success.title}” was saved on {formatDate(success.created_at)}.
          </p>
        </div>
        <p className="text-base text-[var(--muted-text)]">
          The AI check and the nearby check run on the report page. You can also skip them.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="action" onClick={() => router.push(`/complaints/${success.id}`)}>
            Open the report
          </Button>
          <Button variant="outline" onClick={() => router.push("/complaints")}>
            My reports
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
      <ol className="flex items-center gap-2" aria-label="Report steps">
        {STEPS.map((entry) => {
          const active = entry.step === step;
          const done = entry.step < step;
          return (
            <li key={entry.step} className="flex flex-1 items-center gap-2">
              <span
                className={cn(
                  "grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 text-sm font-bold",
                  active
                    ? "border-[var(--navy)] bg-[var(--navy)] text-white"
                    : done
                      ? "border-[var(--status-fixed)] bg-[#E3F4E9] text-[var(--status-fixed)]"
                      : "border-[var(--border-strong)] bg-white text-[var(--muted-text)]",
                )}
                aria-current={active ? "step" : undefined}
              >
                {done ? <Check className="h-4 w-4" aria-hidden /> : entry.step}
              </span>
              <span
                className={cn(
                  "text-sm font-semibold",
                  active ? "text-[var(--navy)]" : "text-[var(--muted-text)]",
                )}
              >
                {entry.label}
              </span>
            </li>
          );
        })}
      </ol>

      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-[#E7B3AA] bg-[#FBE3DF] px-4 py-3 text-sm font-semibold text-[var(--status-urgent)]"
        >
          {error}
        </p>
      ) : null}

      {step === 1 ? (
        <section className="fade-in flex flex-col gap-4 rounded-[20px] border border-[var(--border-strong)] bg-white p-5 sm:p-6">
          <PhotoInput
            value={photo}
            onChange={handlePhotoChange}
            disabled={submitting}
            title="Step 1 · Photo"
          />
          <VisibilityNotice />

          {photo ? (
            <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--page)] p-4">
              <p className="flex items-center gap-2 text-sm font-bold text-[var(--navy)]">
                <Sparkles className="h-4 w-4" aria-hidden />
                AI is reading your photo…
              </p>
              {aiStatus === "loading" ? (
                <div className="mt-3 flex flex-col gap-2" aria-live="polite">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              ) : null}
              {aiStatus !== "loading" && aiMessage ? (
                <div className="mt-2 flex flex-col gap-1" aria-live="polite">
                  <p
                    className={cn(
                      "text-sm",
                      aiStatus === "error" || aiUnrelated
                        ? "text-[var(--status-fixing)]"
                        : "text-[var(--muted-text)]",
                    )}
                  >
                    {aiMessage}
                  </p>
                  <button
                    type="button"
                    className="self-start text-sm font-semibold text-[var(--navy)] underline underline-offset-4"
                    onClick={() => {
                      prefillForRef.current = null;
                      if (photo) void runPrefill(photo);
                    }}
                  >
                    Try again
                  </button>
                </div>
              ) : null}
              {aiStatus === "idle" ? (
                <p className="mt-2 text-sm text-[var(--muted-text)]">
                  The assist fills the next step. You can change every word.
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="flex justify-end">
            <Button type="button" variant="action" onClick={() => void goNext()} disabled={!photo}>
              Next: details
              <ArrowRight aria-hidden />
            </Button>
          </div>
        </section>
      ) : null}

      {step === 2 ? (
        <section className="fade-in flex flex-col gap-4 rounded-[20px] border border-[var(--border-strong)] bg-white p-5 sm:p-6">
          <h2 className="font-heading text-lg font-bold">Step 2 · Details</h2>

          {aiMessage && aiStatus === "done" ? (
            <p className="rounded-2xl border border-[var(--border-strong)] bg-[var(--page)] px-4 py-2 text-sm font-medium text-[var(--slate)]">
              AI suggested. Please check and edit.
            </p>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              value={title}
              maxLength={120}
              onChange={(event) => {
                touchedRef.current.title = true;
                setTitle(event.target.value);
              }}
              placeholder="Deep pothole near the school gate"
              aria-describedby="title-help"
              aria-invalid={Boolean(fieldErrors.title)}
            />
            <p id="title-help" className="text-xs text-[var(--muted-text)]">
              Short and clear, up to 120 characters.
            </p>
            <FieldError>{fieldErrors.title}</FieldError>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">Description *</Label>
            <Textarea
              id="description"
              value={description}
              maxLength={2000}
              onChange={(event) => {
                touchedRef.current.description = true;
                setDescription(event.target.value);
              }}
              placeholder="What do you see? How long has it been there?"
              aria-invalid={Boolean(fieldErrors.description)}
            />
            <FieldError>{fieldErrors.description}</FieldError>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold text-[var(--slate)]">Category</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {CATEGORIES.map((value) => (
                <label
                  key={value}
                  className={cn(
                    "flex min-h-14 cursor-pointer items-start gap-3 rounded-2xl border-2 px-3 py-2.5 transition-colors",
                    category === value
                      ? "border-[var(--navy)] bg-[var(--soft-fill)]"
                      : "border-[var(--border-strong)] bg-white hover:border-[var(--slate)]",
                  )}
                >
                  <input
                    type="radio"
                    name="category"
                    value={value}
                    checked={category === value}
                    onChange={() => {
                      touchedRef.current.category = true;
                      setCategory(value);
                    }}
                    className="mt-1 h-4 w-4 accent-[var(--navy)]"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-[var(--navy)]">
                      {CATEGORY_LABELS[value]}
                    </span>
                    <span className="block text-xs text-[var(--muted-text)]">
                      {CATEGORY_DESCRIPTIONS[value]}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {!phoneKnown ? (
            <div className="flex flex-col gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--page)] p-4">
              <Label htmlFor="phone">
                <span className="inline-flex items-center gap-2">
                  <Phone className="h-4 w-4" aria-hidden />
                  Mobile number *
                </span>
              </Label>
              <div className="flex items-stretch gap-2">
                <span
                  aria-hidden
                  className="grid shrink-0 place-items-center rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--soft-fill)] px-4 font-semibold text-[var(--sidebar)]"
                >
                  +91
                </span>
                <Input
                  id="phone"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  value={phoneDigits}
                  onChange={(event) => {
                    setPhoneError(null);
                    setPhoneDigits(event.target.value.replace(/[^0-9]/g, "").slice(0, 10));
                  }}
                  placeholder="98765 43210"
                  aria-invalid={Boolean(phoneError)}
                  aria-describedby="phone-help"
                />
              </div>
              <p id="phone-help" className="text-xs text-[var(--muted-on-white)]">
                Shared only with CivicLens administrators. Not verified by OTP.
              </p>
              <FieldError>{phoneError}</FieldError>
            </div>
          ) : (
            <p className="flex items-center gap-2 rounded-2xl bg-[var(--soft-fill)] px-4 py-3 text-sm text-[var(--muted-on-tint)]">
              <Phone className="h-4 w-4 shrink-0" aria-hidden />
              The mobile number on your profile goes with this report, for admins only.
            </p>
          )}

          <div className="flex flex-wrap justify-between gap-2">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>
              <ArrowLeft aria-hidden />
              Back
            </Button>
            <Button
              type="button"
              variant="action"
              onClick={() => void goNext()}
              disabled={savingPhone}
            >
              {savingPhone ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {savingPhone ? "Saving number…" : "Next: place"}
              <ArrowRight aria-hidden />
            </Button>
          </div>
        </section>
      ) : null}

      {step === 3 ? (
        <section className="fade-in flex flex-col gap-4 rounded-[20px] border border-[var(--border-strong)] bg-white p-5 sm:p-6">
          <h2 className="font-heading text-lg font-bold">Step 3 · Place</h2>
          <VisibilityNotice />

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={useMyLocation} disabled={locating}>
              {locating ? <Loader2 className="animate-spin" aria-hidden /> : <Crosshair aria-hidden />}
              {locating ? "Finding you…" : "Use my current location"}
            </Button>
            <span className="flex items-center gap-1 text-sm text-[var(--muted-text)]">
              <MapPin className="h-4 w-4" aria-hidden />
              {coords
                ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`
                : "No place selected yet"}
            </span>
          </div>

          <MapView
            items={[]}
            pickMode
            onPick={pickPosition}
            markerPosition={coords}
            focus={coords ? [coords.lng, coords.lat] : DEFAULT_MAP_CENTER}
            className="h-[340px]"
          />
          <FieldError>{fieldErrors.latitude ?? fieldErrors.longitude}</FieldError>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="address">Address or landmark</Label>
            <Input
              id="address"
              value={address}
              maxLength={300}
              onChange={(event) => {
                autoAddressRef.current = false;
                setAddress(event.target.value);
              }}
              placeholder="Opposite the bus stop, 3rd cross"
            />
            {geocoding ? (
              <p className="flex items-center gap-2 text-xs text-[var(--muted-text)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                Looking up the address…
              </p>
            ) : null}
            {geocodeNote ? (
              <p className="flex items-start gap-2 text-xs text-[var(--status-fixing)]">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                {geocodeNote}
              </p>
            ) : null}
          </div>

          <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--page)] p-4">
            <p className="font-heading text-base font-bold text-[var(--navy)]">
              Similar reports nearby
            </p>
            {similarStatus === "loading" ? (
              <p className="mt-2 flex items-center gap-2 text-sm text-[var(--muted-text)]">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Checking within 150 m…
              </p>
            ) : null}
            {similarStatus === "error" ? (
              <p className="mt-2 text-sm text-[var(--status-fixing)]">{similarError}</p>
            ) : null}
            {similarStatus === "idle" && coords && similar.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--muted-text)]">
                No similar open report nearby. Your report will be the first.
              </p>
            ) : null}
            {similar.length > 0 ? (
              <ul className="mt-3 flex flex-col gap-3">
                {similar.map((item) => (
                  <li key={item.id} className="rounded-2xl border border-[var(--border-strong)] bg-white p-3">
                    <p className="text-sm font-semibold text-[var(--navy)]">{item.title}</p>
                    <p className="text-xs text-[var(--muted-text)]">
                      {CATEGORY_LABELS[item.category]} · {Math.round(item.distance_m)} m away ·{" "}
                      {formatRelative(item.created_at)}
                    </p>
                    <div className="mt-2">
                      <MeTooButton
                        complaintId={item.id}
                        initialCount={item.supporters_count}
                        initialSupported={item.supported}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-3 text-xs text-[var(--muted-text)]">
              If one of these is the same problem, add Me too instead. You can still send a new
              report.
            </p>
          </div>

          <div className="flex flex-wrap justify-between gap-2">
            <Button type="button" variant="outline" onClick={() => setStep(2)}>
              <ArrowLeft aria-hidden />
              Back
            </Button>
            <Button type="submit" variant="action" size="lg" disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {submitting
                ? "Saving report…"
                : similar.length > 0
                  ? "Submit as a new report anyway"
                  : "Submit report"}
            </Button>
          </div>
          <p className="text-xs text-[var(--muted-text)]">
            Your report stays in CivicLens. It is not sent to any government office.
          </p>
        </section>
      ) : null}
    </form>
  );
}
