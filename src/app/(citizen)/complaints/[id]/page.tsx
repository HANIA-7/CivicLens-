import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldCheck, Users } from "lucide-react";
import { requireUser } from "@/server/guards";
import { getComplaintForViewer, getHistory } from "@/server/services/complaint";
import { getLatestAnalysis } from "@/server/services/ai";
import { getResolutionForViewer } from "@/server/services/resolution";
import { StatusBadge, SeverityBadge, CategoryTag, UrgentBadge } from "@/components/common/status-badge";
import { ProgressTracker } from "@/components/common/progress-tracker";
import { AnalysisPanel } from "@/components/complaints/analysis-panel";
import { BeforeAfterSlider } from "@/components/complaints/before-after-slider";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { CATEGORY_LABELS, SEVERITY_LABELS, STATUS_LABELS } from "@/lib/constants";
import { PRIORITY_NOTE } from "@/lib/content";
import { priorityReasons } from "@/lib/priority";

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

  const isAdmin = user.role === "admin";
  const isOwner = complaint.user_id === user.id;

  const [history, analysis, resolution] = await Promise.all([
    getHistory(id, user).catch(() => []),
    getLatestAnalysis(id, user).catch(() => null),
    getResolutionForViewer(id, user, complaint.user_id).catch(() => null),
  ]);

  const reasons = priorityReasons(complaint.priority_breakdown);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Link
          href="/complaints"
          className="flex w-fit items-center gap-1 text-sm font-semibold text-[var(--navy)] underline underline-offset-4"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          All my reports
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
          Reported {formatDate(complaint.created_at)} · Updated {formatDate(complaint.updated_at)}
          {complaint.supporters_count > 0
            ? ` · ${complaint.supporters_count} ${complaint.supporters_count === 1 ? "person says" : "people say"} me too`
            : ""}
        </p>
      </div>

      <div className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
        <ProgressTracker status={complaint.status} history={history} createdAt={complaint.created_at} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-4 rounded-[20px] border border-[var(--border-strong)] bg-white p-5 sm:p-6">
            <h2 className="font-heading text-lg font-bold">The photo and what you told us</h2>
            {complaint.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={complaint.image_url}
                alt={`Photo of ${complaint.title}`}
                className="max-h-[440px] w-full rounded-[20px] object-cover"
              />
            ) : (
              <p className="rounded-2xl border-2 border-dashed border-[var(--border-strong)] px-4 py-6 text-center text-base text-[var(--muted-text)]">
                The photo could not be loaded.
              </p>
            )}
            <p className="whitespace-pre-line text-base leading-relaxed text-[var(--body-text)]">
              {complaint.description}
            </p>
            <dl className="grid gap-2 border-t border-[var(--border-strong)] pt-3 text-sm">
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
                  {complaint.severity_source === "ai_suggested" ? " (AI suggestion)" : ""}
                  {complaint.severity_source === "admin_verified" ? " (Admin verified)" : ""}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--muted-text)]">Place</dt>
                <dd className="text-right font-semibold text-[var(--navy)]">
                  {complaint.address_text || "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--muted-text)]">Status</dt>
                <dd className="font-semibold text-[var(--navy)]">
                  {STATUS_LABELS[complaint.status]}
                </dd>
              </div>
            </dl>
          </section>

          {resolution?.after_image_url && complaint.image_url ? (
            <section className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-strong)] bg-white p-5 sm:p-6">
              <h2 className="font-heading text-lg font-bold">Before and after</h2>
              <p className="text-sm text-[var(--muted-text)]">
                An admin confirmed this fix on {formatDate(resolution.decided_at ?? resolution.created_at)}.
                {resolution.admin_note ? ` Note: ${resolution.admin_note}` : ""}
              </p>
              <BeforeAfterSlider
                beforeUrl={complaint.image_url}
                afterUrl={resolution.after_image_url}
                caption="Drag the handle or use the arrow keys to compare."
              />
            </section>
          ) : null}

          <section className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-strong)] bg-white p-5 sm:p-6">
            <h2 className="font-heading text-lg font-bold">What happened</h2>
            {history.length === 0 ? (
              <p className="text-sm text-[var(--muted-text)]">No history yet.</p>
            ) : (
              <ol className="flex flex-col gap-3">
                {history.map((entry) => (
                  <li key={entry.id} className="flex gap-3">
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--slate)]"
                      aria-hidden
                    />
                    <div>
                      <p className="text-sm font-semibold text-[var(--navy)]">
                        {entry.old_status ? `${STATUS_LABELS[entry.old_status]} → ` : ""}
                        {STATUS_LABELS[entry.new_status]}
                      </p>
                      <p className="text-xs text-[var(--muted-text)]">
                        {formatDate(entry.created_at)}
                        {entry.remarks ? ` · ${entry.remarks}` : ""}
                      </p>
                    </div>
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
              {Math.round(complaint.priority_score)}
              <span className="text-sm font-medium text-[var(--muted-text)]"> / 100</span>
            </p>
            <p className="text-xs text-[var(--muted-text)]">
              {complaint.priority_source === "admin"
                ? "Set by an admin"
                : "Calculated by CivicLens from real reports"}
            </p>
            {reasons.length > 0 ? (
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {reasons.map((reason) => (
                  <li
                    key={reason.label}
                    className="rounded-full bg-[var(--page)] px-2.5 py-1 text-xs font-medium text-[var(--body-text)]"
                  >
                    {reason.label}
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-1 text-xs text-[var(--muted-text)]">{PRIORITY_NOTE}</p>
            <p className="flex items-center gap-1.5 text-sm text-[var(--muted-text)]">
              <Users className="h-4 w-4" aria-hidden />
              {complaint.supporters_count} {complaint.supporters_count === 1 ? "person says" : "people say"} me too
            </p>
          </section>

          {isOwner || isAdmin ? (
            <AnalysisPanel
              complaintId={complaint.id}
              initialAnalysis={analysis}
              canOpenOthers={isAdmin || isOwner}
            />
          ) : null}

          {isAdmin ? (
            <Button asChild variant="outline">
              <Link href={`/admin/complaints/${complaint.id}`}>
                <ShieldCheck aria-hidden />
                Open in admin view
              </Link>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
