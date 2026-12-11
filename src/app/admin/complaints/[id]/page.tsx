import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/guards";
import { getComplaintForViewer, getHistory } from "@/server/services/complaint";
import { getLatestAnalysis } from "@/server/services/ai";
import { StatusBadge, SeverityBadge } from "@/components/common/status-badge";
import { AdminControls } from "@/components/complaints/admin-controls";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";
import { CATEGORY_LABELS, SEVERITY_LABELS } from "@/lib/constants";
import { allowedNextStatuses } from "@/server/services/status";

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

  const [history, analysis] = await Promise.all([
    getHistory(id, admin).catch(() => []),
    getLatestAnalysis(id, admin).catch(() => null),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/admin/complaints" className="text-sm text-[var(--slate-blue)] hover:underline">
          ← All reports
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={complaint.status} />
          <SeverityBadge severity={complaint.severity} />
          <span className="text-xs text-[var(--muted-text)]">{CATEGORY_LABELS[complaint.category]}</span>
        </div>
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">{complaint.title}</h1>
        <p className="text-xs text-[var(--muted-text)]">
          Reporter: {complaint.reporter_name ?? "Unknown"} · Created {formatDate(complaint.created_at)}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Report</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {complaint.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={complaint.image_url}
                  alt={`Photo of ${complaint.title}`}
                  className="max-h-[420px] w-full rounded-2xl object-cover"
                />
              ) : (
                <p className="text-sm text-[var(--muted-text)]">Photo unavailable.</p>
              )}
              <p className="whitespace-pre-line text-sm">{complaint.description}</p>
              <dl className="grid gap-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted-text)]">Address</dt>
                  <dd>{complaint.address_text || "—"}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted-text)]">Coordinates</dt>
                  <dd>
                    {complaint.latitude.toFixed(5)}, {complaint.longitude.toFixed(5)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted-text)]">Severity</dt>
                  <dd>
                    {complaint.severity ? SEVERITY_LABELS[complaint.severity] : "Not rated"}
                    {complaint.severity_source === "admin_verified" ? " (Admin verified)" : ""}
                    {complaint.severity_source === "ai_suggested" ? " (AI suggested)" : ""}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>History</CardTitle>
            </CardHeader>
            <CardContent>
              {history.length === 0 ? (
                <p className="text-sm text-[var(--muted-text)]">No history yet.</p>
              ) : (
                <ol className="flex flex-col gap-3">
                  {history.map((entry) => (
                    <li key={entry.id} className="border-l-2 border-[var(--pale-mist)] pl-3">
                      <p className="text-sm font-medium">
                        {entry.old_status ? `${entry.old_status.replace(/_/g, " ")} → ` : ""}
                        {entry.new_status.replace(/_/g, " ")}
                      </p>
                      <p className="text-xs text-[var(--muted-text)]">
                        {formatDate(entry.created_at)}
                        {entry.remarks ? ` · ${entry.remarks}` : ""}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Priority</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <p className="font-heading text-3xl font-bold text-[var(--navy)]">
                {Math.round(complaint.priority_score)}{" "}
                <span className="text-sm font-medium text-[var(--muted-text)]">/ 100</span>
              </p>
              <p className="text-xs text-[var(--muted-text)]">
                Source: {complaint.priority_source === "admin" ? "Admin verified" : "Calculated by CivicLens"}
              </p>
              {complaint.priority_breakdown ? (
                <ul className="mt-1 flex flex-col gap-1 text-xs text-[var(--muted-text)]">
                  <li>Severity: {Math.round(complaint.priority_breakdown.severity)}</li>
                  <li>Nearby similar: {Math.round(complaint.priority_breakdown.nearbySimilar)}</li>
                  <li>Recency: {Math.round(complaint.priority_breakdown.recency)}</li>
                  <li>Category risk: {Math.round(complaint.priority_breakdown.categoryRisk)}</li>
                </ul>
              ) : (
                <p className="text-xs text-[var(--muted-text)]">No breakdown stored yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>AI suggestion (not verified)</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              {analysis?.analysis_status === "completed" ? (
                <div className="flex flex-col gap-2">
                  <p className="font-medium text-[var(--navy)]">{analysis.summary}</p>
                  <p className="text-xs text-[var(--muted-text)]">
                    Suggested: {analysis.predicted_category ? CATEGORY_LABELS[analysis.predicted_category] : "—"} ·{" "}
                    {analysis.suggested_severity ?? "—"} · confidence{" "}
                    {analysis.confidence_score !== null
                      ? `${Math.round((analysis.confidence_score ?? 0) * 100)}%`
                      : "—"}
                  </p>
                  <p className="text-xs">{analysis.evidence_description}</p>
                </div>
              ) : (
                <p className="text-xs text-[var(--muted-text)]">
                  {analysis?.analysis_status === "failed"
                    ? `AI analysis failed: ${analysis.error_message ?? "unknown error"}`
                    : "No completed AI analysis."}
                </p>
              )}
            </CardContent>
          </Card>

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
