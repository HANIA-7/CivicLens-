"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, Loader2, Sparkles, TriangleAlert, XCircle } from "lucide-react";
import type { ResolutionCheck } from "@/types";
import { api, ApiClientError } from "@/services/api-client";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea, Label } from "@/components/ui/input";
import { PhotoInput, type PhotoSelection } from "@/components/forms/photo-input";
import { BeforeAfterSlider } from "./before-after-slider";

const SAME_LOCATION_LABEL: Record<string, string> = {
  same: "Same place",
  different: "Different place",
  unclear: "Not clear",
};

const ASSESSMENT_LABEL: Record<string, string> = {
  likely_resolved: "Looks fixed",
  partially_resolved: "Partly fixed",
  still_visible: "Problem still visible",
  inconclusive: "Cannot tell",
};

const ASSESSMENT_TONE: Record<string, string> = {
  likely_resolved: "text-[var(--status-fixed)]",
  partially_resolved: "text-[var(--status-fixing)]",
  still_visible: "text-[var(--status-urgent)]",
  inconclusive: "text-[var(--muted-text)]",
};

/** Admin tool: after photo, Gemini suggestion, then a human decision. */
export function ResolutionPanel({
  complaintId,
  beforeImageUrl,
  initialChecks,
  status,
}: {
  complaintId: string;
  beforeImageUrl: string | null;
  initialChecks: ResolutionCheck[];
  status: string;
}) {
  const router = useRouter();
  const [checks, setChecks] = useState<ResolutionCheck[]>(initialChecks);
  const [photo, setPhoto] = useState<PhotoSelection | null>(null);
  const [processing, setProcessing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [deciding, setDeciding] = useState<"confirmed_resolved" | "not_resolved" | null>(null);
  const [decisionMessage, setDecisionMessage] = useState<string | null>(null);

  const latest = checks[0] ?? null;

  async function upload() {
    if (!photo || uploading) return;
    setUploading(true);
    setError(null);
    setWarning(null);
    setDecisionMessage(null);
    try {
      const formData = new FormData();
      formData.append("photo", photo.file);
      const result = await api.upload<{ check: ResolutionCheck; warning: string | null }>(
        `/api/admin/complaints/${complaintId}/resolution-check`,
        formData,
        45_000,
      );
      setChecks((current) => [result.check, ...current]);
      setWarning(result.warning);
      setPhoto(null);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "The after photo could not be checked. Please try again.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function decide(decision: "confirmed_resolved" | "not_resolved") {
    if (!latest || deciding) return;
    setDeciding(decision);
    setError(null);
    setDecisionMessage(null);
    try {
      await api.patch(`/api/admin/complaints/${complaintId}/resolution-decision`, {
        checkId: latest.id,
        decision,
        note: note.trim() || undefined,
      });
      setDecisionMessage(
        decision === "confirmed_resolved"
          ? "Marked as fixed. The reporter can now see the before and after photos."
          : "Kept open. Your note is in the history.",
      );
      setChecks((current) =>
        current.map((check) =>
          check.id === latest.id
            ? {
                ...check,
                admin_decision: decision,
                admin_note: note.trim() || null,
                decided_at: new Date().toISOString(),
              }
            : check,
        ),
      );
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "The decision could not be saved. Please try again.",
      );
    } finally {
      setDeciding(null);
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-[20px] border border-[var(--border-strong)] bg-white p-5 sm:p-6">
      <div>
        <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-[var(--navy)]">
          <Camera className="h-5 w-5" aria-hidden />
          Fix check with an after photo
        </h2>
        <p className="mt-1 text-sm text-[var(--muted-text)]">
          Take a new photo of the same place. AI compares the two photos. You decide.
        </p>
      </div>

      {latest && beforeImageUrl && latest.after_image_url ? (
        <BeforeAfterSlider
          beforeUrl={beforeImageUrl}
          afterUrl={latest.after_image_url}
          caption={`Latest after photo: ${formatDate(latest.created_at)}`}
        />
      ) : null}

      {latest ? (
        <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--page)] p-4">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--muted-text)]">
            <Sparkles className="h-4 w-4" aria-hidden />
            AI suggestion (not verified)
          </p>
          {latest.ai_status === "completed" ? (
            <div className="mt-2 flex flex-col gap-1 text-sm">
              <p className={`font-heading text-base font-bold ${ASSESSMENT_TONE[latest.assessment ?? ""] ?? ""}`}>
                {ASSESSMENT_LABEL[latest.assessment ?? ""] ?? "Cannot tell"}
              </p>
              <p className="text-[var(--body-text)]">{latest.reason}</p>
              <p className="text-[var(--muted-text)]">
                {SAME_LOCATION_LABEL[latest.same_location ?? ""] ?? "Not clear"} · confidence{" "}
                {latest.confidence !== null ? `${Math.round(latest.confidence * 100)}%` : "—"}
              </p>
              <p className="text-xs text-[var(--muted-text)]">
                Model: {latest.ai_model ?? "unknown"}. AI never changes the status by itself.
              </p>
            </div>
          ) : (
            <div className="mt-2 flex items-start gap-2 text-sm text-[var(--status-fixing)]">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              The AI check failed, but the photo is saved. Decide yourself or upload another photo.
              {latest.error_message ? (
                <span className="sr-only">Error: {latest.error_message}</span>
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      <div className="rounded-2xl border border-[var(--border-strong)] p-4">
        <PhotoInput
          value={photo}
          onChange={setPhoto}
          onProcessing={setProcessing}
          title="After photo"
          disabled={uploading}
          hint="JPG, PNG or WebP. The photo is saved with this check."
        />
        <Button
          type="button"
          className="mt-3"
          variant="action"
          onClick={() => void upload()}
          disabled={!photo || uploading || processing}
        >
          {uploading ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
          {uploading ? "Checking the photo…" : "Check with AI"}
        </Button>
      </div>

      {warning ? (
        <p role="status" className="rounded-2xl border border-[#E9C98B] bg-[#FDF0D5] px-4 py-2 text-sm font-medium text-[var(--status-fixing)]">
          {warning}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-2xl border border-[#E7B3AA] bg-[#FBE3DF] px-4 py-2 text-sm font-semibold text-[var(--status-urgent)]">
          {error}
        </p>
      ) : null}

      {latest ? (
        <div className="flex flex-col gap-3 border-t border-[var(--border-strong)] pt-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="decision-note">Note for the history (optional)</Label>
            <Textarea
              id="decision-note"
              value={note}
              maxLength={500}
              onChange={(event) => setNote(event.target.value)}
              placeholder="What did you see on site?"
              className="min-h-20"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => void decide("confirmed_resolved")}
              disabled={Boolean(deciding) || status === "resolved"}
            >
              {deciding === "confirmed_resolved" ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <CheckCircle2 aria-hidden />
              )}
              Confirm resolved
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void decide("not_resolved")}
              disabled={Boolean(deciding)}
            >
              {deciding === "not_resolved" ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <XCircle aria-hidden />
              )}
              Not resolved / keep open
            </Button>
          </div>
          {status === "resolved" ? (
            <p className="text-sm text-[var(--muted-text)]">
              This report is already marked as fixed.
            </p>
          ) : null}
          {decisionMessage ? (
            <p role="status" className="text-sm font-semibold text-[var(--status-fixed)]">
              {decisionMessage}
            </p>
          ) : null}
          {latest.admin_decision ? (
            <p className="text-sm text-[var(--muted-text)]">
              Admin decision:{" "}
              <strong className="text-[var(--navy)]">
                {latest.admin_decision === "confirmed_resolved" ? "Confirmed resolved" : "Not resolved"}
              </strong>
              {latest.decided_at ? ` · ${formatDate(latest.decided_at)}` : ""}
              {latest.admin_note ? ` · ${latest.admin_note}` : ""}
            </p>
          ) : null}
        </div>
      ) : null}

      {checks.length > 1 ? (
        <div className="border-t border-[var(--border-strong)] pt-4">
          <h3 className="font-heading text-base font-bold">Earlier checks</h3>
          <ul className="mt-2 flex flex-col gap-2 text-sm">
            {checks.slice(1).map((check) => (
              <li key={check.id} className="rounded-2xl bg-[var(--page)] px-3 py-2">
                {formatDate(check.created_at)} ·{" "}
                {check.ai_status === "completed"
                  ? ASSESSMENT_LABEL[check.assessment ?? ""] ?? "Cannot tell"
                  : "AI check failed"}{" "}
                ·{" "}
                {check.admin_decision
                  ? check.admin_decision === "confirmed_resolved"
                    ? "confirmed resolved"
                    : "not resolved"
                  : "no decision yet"}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
