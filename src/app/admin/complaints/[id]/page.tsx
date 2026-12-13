import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/server/guards";
import { getComplaintForViewer, getHistory } from "@/server/services/complaint";
import { getLatestAnalysis } from "@/server/services/ai";
import { getResolutionHistory } from "@/server/services/resolution";
import { StatusBadge, SeverityBadge, CategoryTag, UrgentBadge } from "@/components/common/status-badge";
import { ProgressTracker } from "@/components/common/progress-tracker";
import { AdminControls } from "@/components/complaints/admin-controls";
import { ResolutionPanel } from "@/components/complaints/resolution-panel";
import { formatDate } from "@/lib/utils";
import { CATEGORY_LABELS, SEVERITY_LABELS, STATUS_LABELS } from "@/lib/constants";
import { allowedNextStatuses } from "@/server/services/status";
import { priorityReasons } from "@/lib/priority";

export const dynamic = "force-dynamic";

export default async function AdminComplaintDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const admin = await requireAdmin();

  let complaint;
  try {
    complaint = await getComplaintForViewer(id, admin);
  } catch {
    notFound();
  }

  const [history, analysis, checks] = await Promise.all([
    getHistory(id, admin).catch(() => []),
    getLatestAnalysis(id, admin).catch(() => null),
    getResolutionHistory(id).catch(() => []),
  ]);

  const reasons = priorityReasons(complaint.priority_breakdown);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Link
          href="/admin/complaints"
          className="flex w-fit items-center gap-1 text-sm font-semibold text-[var(--navy)] underline underline-offset-4"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to the queue
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <CategoryTag category={complaint.category} />
          <StatusBadge status={complaint.status} />
          <UrgentBadge
            status={complaint.status}
            priorityScore={complaint.priority_score}
            severity={complaint.severity}
          />
          <SeverityBadge severity={complaint.severity} />
        </div>
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">{complaint.title}</h1>
        <p className="text-sm text-[var(--muted-text)]">
          Reporter: {complaint.reporter_name ?? "Unknown"} · Created{" "}
          {formatDate(complaint.created_at)} · Updated {formatDate(complaint.updated_at)}
        </p>
      </div>

      <div className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
        <ProgressTracker status={complaint.status} history={history} createdAt={complaint.created_at} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-4 rounded-[20px] border border-[var(--border-strong)] bg-white p-5 sm:p-6">
            <h2 className="font-heading text-lg font-bold">The report</h2>
            {complaint.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={complaint.image_url}
                alt={`Photo of ${complaint.title}`}
                className="max-h-[420px] w-full rounded-[20px] object-cover"
              />
            ) : (
              <p className="text-base text-[var(--muted-text)]">Photo unavailable.</p>
            )}
            <p className="whitespace-pre-line text-base">{complaint.description}</p>
            <dl className="grid gap-2 border-t border-[var(--border-strong)] pt-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--muted-text)]">Place</dt>
                <dd className="text-right font-semibold text-[var(--navy)]">
                  {complaint.address_text || "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--muted-text)]">Coordinates</dt>
                <dd className="font-semibold text-[var(--navy)]">
                  {complaint.latitude.toFixed(5)}, {complaint.longitude.toFixed(5)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--muted-text)]">Category</dt>
                <dd className="font-semibold text-[var(--navy)]">
                  {CATEGORY_LABELS[complaint.category]}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--muted-text)]">Severity</dt>
                <dd className="text-right font-semibold text-[var(--navy)]">
                  {complaint.severity ? SEVERITY_LABELS[complaint.severity] : "Not rated"}
                  {complaint.severity_source === "admin_verified" ? " (Admin verified)" : ""}
                  {complaint.severity_source === "ai_suggested" ? " (AI suggested)" : ""}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--muted-text)]">Supporters</dt>
                <dd className="font-semibold text-[var(--navy)]">{complaint.supporters_count}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--muted-text)]">Reporter phone</dt>
                <dd className="text-right">
                  {complaint.reporter_phone ? (
                    <>
                      <a
                        href={`tel:${complaint.reporter_phone}`}
                        className="font-semibold text-[var(--primary)] underline underline-offset-4"
                      >
                        {complaint.reporter_phone}
                      </a>
                      <span className="mt-0.5 block text-xs text-[var(--muted-text)]">
                        Provided by the reporter. Not OTP-verified.
                      </span>
                    </>
                  ) : (
                    <span className="font-semibold text-[var(--navy)]">Not provided</span>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <ResolutionPanel
            complaintId={complaint.id}
            beforeImageUrl={complaint.image_url ?? null}
            initialChecks={checks}
            status={complaint.status}
          />

          <section className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-strong)] bg-white p-5 sm:p-6">
            <h2 className="font-heading text-lg font-bold">Status history</h2>
            {history.length === 0 ? (
              <p className="text-sm text-[var(--muted-text)]">No history yet.</p>
            ) : (
              <ol className="flex flex-col gap-3">
                {history.map((entry) => (
                  <li key={entry.id} className="border-l-2 border-[var(--border-strong)] pl-3">
                    <p className="text-sm font-semibold text-[var(--navy)]">
                      {entry.old_status ? `${STATUS_LABELS[entry.old_status]} → ` : ""}
                      {STATUS_LABELS[entry.new_status]}
                    </p>
                    <p className="text-xs text-[var(--muted-text)]">
                      {formatDate(entry.created_at)}
                      {entry.remarks ? ` · ${entry.remarks}` : ""}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-2 rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
            <h2 className="font-heading text-lg font-bold">Priority</h2>
            <p className="font-heading text-3xl font-bold text-[var(--navy)]">
              {Math.round(complaint.priority_score)}{" "}
              <span className="text-sm font-medium text-[var(--muted-text)]">/ 100</span>
            </p>
            <p className="text-xs text-[var(--muted-text)]">
              Source:{" "}
              {complaint.priority_source === "admin" ? "Admin verified" : "Calculated by CivicLens"}
            </p>
            {reasons.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5">
                {reasons.map((reason) => (
                  <li
                    key={reason.label}
                    className="rounded-full bg-[var(--page)] px-2.5 py-1 text-xs font-medium text-[var(--body-text)]"
                  >
                    {reason.label}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--muted-text)]">No breakdown stored yet.</p>
            )}
          </section>

          <section className="flex flex-col gap-2 rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
            <h2 className="font-heading text-lg font-bold">AI suggestion (not verified)</h2>
            {analysis?.analysis_status === "completed" ? (
              <div className="flex flex-col gap-2 text-sm">
                <p className="font-semibold text-[var(--navy)]">{analysis.summary}</p>
                <p className="text-xs text-[var(--muted-text)]">
                  Suggested:{" "}
                  {analysis.predicted_category
                    ? CATEGORY_LABELS[analysis.predicted_category]
                    : "—"}{" "}
                  · {analysis.suggested_severity ?? "—"} · confidence{" "}
                  {analysis.confidence_score !== null
                    ? `${Math.round((analysis.confidence_score ?? 0) * 100)}%`
                    : "—"}
                </p>
                <p className="text-sm">{analysis.evidence_description}</p>
                <p className="text-xs text-[var(--muted-text)]">{analysis.severity_reason}</p>
              </div>
            ) : (
              <p className="text-sm text-[var(--muted-text)]">
                {analysis?.analysis_status === "failed"
                  ? `AI analysis failed: ${analysis.error_message ?? "unknown error"}`
                  : "No completed AI analysis."}
              </p>
            )}
          </section>

          <AdminControls
            complaintId={complaint.id}
            currentStatus={complaint.status}
            allowedStatuses={allowedNextStatuses(complaint.status)}
            currentSeverity={complaint.severity}
            currentPriority={Math.round(complaint.priority_score)}
          />
        </div>
      </div>
    </div>
  );
}
