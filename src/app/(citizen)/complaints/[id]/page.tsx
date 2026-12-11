import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/server/guards";
import { getComplaintForViewer, getHistory } from "@/server/services/complaint";
import { getLatestAnalysis } from "@/server/services/ai";
import { StatusBadge, SeverityBadge, CategoryLabel } from "@/components/common/status-badge";
import { AnalysisPanel } from "@/components/complaints/analysis-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { CATEGORY_LABELS, PRIORITY_NOTE, SEVERITY_LABELS } from "@/lib/content";
import { HIGH_PRIORITY_THRESHOLD } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function ComplaintDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();

  let complaint;
  try {
    complaint = await getComplaintForViewer(id, user);
  } catch {
    notFound();
  }

  const [history, analysis] = await Promise.all([
    getHistory(id, user).catch(() => []),
    getLatestAnalysis(id, user).catch(() => null),
  ]);

  const isAdmin = user.role === "admin";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/complaints" className="text-sm text-[var(--slate-blue)] hover:underline">
          ← All reports
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={complaint.status} />
          <SeverityBadge severity={complaint.severity} />
          <CategoryLabel category={complaint.category} />
        </div>
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">{complaint.title}</h1>
        <p className="text-xs text-[var(--muted-text)]">
          Reported {formatDate(complaint.created_at)} · Updated {formatDate(complaint.updated_at)}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Photo and description</CardTitle>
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
                <p className="rounded-xl border border-dashed border-[var(--pale-mist)] px-4 py-6 text-center text-sm text-[var(--muted-text)]">
                  The photo could not be loaded.
                </p>
              )}
              <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--body-text)]">
                {complaint.description}
              </p>
              <dl className="grid gap-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted-text)]">Category</dt>
                  <dd className="font-medium">{CATEGORY_LABELS[complaint.category]}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted-text)]">Severity</dt>
                  <dd className="font-medium">
                    {complaint.severity ? SEVERITY_LABELS[complaint.severity] : "Not rated"}
                    {complaint.severity_source === "ai_suggested" ? " (AI suggestion)" : ""}
                    {complaint.severity_source === "admin_verified" ? " (Admin verified)" : ""}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted-text)]">Address</dt>
                  <dd className="font-medium">{complaint.address_text || "—"}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted-text)]">Location</dt>
                  <dd className="font-medium">
                    {complaint.latitude.toFixed(5)}, {complaint.longitude.toFixed(5)}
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
              <ol className="flex flex-col gap-3">
                {history.map((entry) => (
                  <li key={entry.id} className="flex gap-3">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--slate-blue)]" aria-hidden />
                    <div>
                      <p className="text-sm font-medium text-[var(--navy)]">
                        {entry.old_status ? `${entry.old_status.replace(/_/g, " ")} → ` : ""}
                        {entry.new_status.replace(/_/g, " ")}
                      </p>
                      <p className="text-xs text-[var(--muted-text)]">
                        {formatDate(entry.created_at)}
                        {entry.remarks ? ` · ${entry.remarks}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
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
                {Math.round(complaint.priority_score)}
                <span className="text-sm font-medium text-[var(--muted-text)]"> / 100</span>
              </p>
              <p className="text-xs text-[var(--muted-text)]">
                {complaint.priority_score >= HIGH_PRIORITY_THRESHOLD ? "High priority" : "Standard priority"} ·{" "}
                {complaint.priority_source === "admin" ? "Admin verified" : "Calculated by CivicLens"}
              </p>
              <p className="text-xs text-[var(--muted-text)]">{PRIORITY_NOTE}</p>
            </CardContent>
          </Card>

          <AnalysisPanel
            complaintId={complaint.id}
            initialAnalysis={analysis}
            canOpenOthers={isAdmin || complaint.user_id === user.id}
          />

          {isAdmin ? (
            <Button asChild variant="outline">
              <Link href={`/admin/complaints/${complaint.id}`}>Open in admin view</Link>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
