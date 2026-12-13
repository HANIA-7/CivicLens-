import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, HandHeart, MapPin, ShieldCheck, Sparkles, Users } from "lucide-react";
import { requireUser } from "@/server/guards";
import { getReportDetail } from "@/server/services/report-view";
import { getSupportState } from "@/server/services/support";
import { StatusBadge, SeverityBadge, CategoryTag, UrgentBadge } from "@/components/common/status-badge";
import { ProgressTracker } from "@/components/common/progress-tracker";
import { BeforeAfterSlider } from "@/components/complaints/before-after-slider";
import { MeTooButton } from "@/components/complaints/me-too-button";
import { MapView } from "@/components/maps/map-view";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { CATEGORY_LABELS, SEVERITY_LABELS, STATUS_LABELS } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function ComplaintDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();

  let report;
  try {
    report = await getReportDetail(id, user);
  } catch {
    notFound();
  }

  const support = await getSupportState(id, user.id).catch(() => ({
    supporters: report.supporters_count,
    supported: false,
  }));
  const open = report.status !== "resolved" && report.status !== "rejected";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <Link
          href={report.is_owner ? "/complaints" : "/community"}
          className="flex w-fit items-center gap-1 text-sm font-semibold text-[var(--primary)] underline underline-offset-4"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {report.is_owner ? "All my reports" : "Community reports"}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <CategoryTag category={report.category} />
          <StatusBadge status={report.status} />
          <UrgentBadge
            status={report.status}
            priorityScore={report.priority_score}
            severity={report.severity}
          />
          <SeverityBadge severity={report.severity} />
        </div>
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">{report.title}</h1>
        <p className="text-sm text-[var(--muted-on-white)]">
          {report.is_owner ? "Your report" : report.reporter_label} · Reported{" "}
          {formatDate(report.created_at)}
          {report.supporters_count > 0
            ? ` · ${report.supporters_count} ${report.supporters_count === 1 ? "person says" : "people say"} me too`
            : ""}
        </p>
      </div>

      <div className="card-surface p-5">
        <ProgressTracker
          status={report.status}
          history={report.history.map((entry, index) => ({
            id: `${entry.created_at}-${index}`,
            complaint_id: report.id,
            changed_by: null,
            old_status: entry.old_status,
            new_status: entry.new_status,
            remarks: entry.note ?? null,
            created_at: entry.created_at,
          }))}
          createdAt={report.created_at}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="flex flex-col gap-5">
          <section className="card-surface flex flex-col gap-4 p-5 sm:p-6">
            <h2 className="font-heading text-lg font-bold">The photo and the report</h2>
            {report.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={report.image_url}
                alt={`Photo of ${report.title}`}
                className="max-h-[440px] w-full rounded-[20px] object-cover"
              />
            ) : (
              <p className="rounded-2xl border-2 border-dashed border-[var(--border-strong)] px-4 py-6 text-center text-base text-[var(--muted-on-white)]">
                The photo could not be loaded.
              </p>
            )}
            <p className="whitespace-pre-line text-base leading-relaxed text-[var(--ink)]">
              {report.description}
            </p>
            <dl className="grid gap-2 border-t border-[var(--border-soft)] pt-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--muted-on-white)]">Category</dt>
                <dd className="font-semibold text-[var(--sidebar)]">
                  {CATEGORY_LABELS[report.category]}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--muted-on-white)]">Severity</dt>
                <dd className="text-right font-semibold text-[var(--sidebar)]">
                  {report.severity ? SEVERITY_LABELS[report.severity] : "Not rated"}
                  {report.severity_source === "ai_suggested" ? " (AI suggestion)" : ""}
                  {report.severity_source === "admin_verified" ? " (Admin verified)" : ""}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--muted-on-white)]">Place</dt>
                <dd className="text-right font-semibold text-[var(--sidebar)]">
                  {report.address_text || "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--muted-on-white)]">Status</dt>
                <dd className="font-semibold text-[var(--sidebar)]">
                  {STATUS_LABELS[report.status]}
                </dd>
              </div>
              {report.reporter_phone ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted-on-white)]">Contact number</dt>
                  <dd className="text-right">
                    <a
                      href={`tel:${report.reporter_phone}`}
                      className="font-semibold text-[var(--primary)] underline underline-offset-4"
                    >
                      {report.reporter_phone}
                    </a>
                    <span className="mt-0.5 block text-xs text-[var(--muted-on-white)]">
                      {report.is_owner
                        ? "The number you typed. Not verified by OTP."
                        : "Provided by the reporter. Not OTP-verified."}
                    </span>
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="card-surface flex flex-col gap-3 p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-heading text-lg font-bold">
              <MapPin className="h-5 w-5 text-[var(--primary)]" aria-hidden />
              Where it is
            </h2>
            <MapView
              items={[
                {
                  id: report.id,
                  title: report.title,
                  category: report.category,
                  status: report.status,
                  severity: report.severity,
                  latitude: report.latitude,
                  longitude: report.longitude,
                  created_at: report.created_at,
                },
              ]}
              focus={[report.longitude, report.latitude]}
              className="h-64 w-full"
              showStyleSwitch={false}
              isAdmin={report.is_admin}
            />
            <p className="text-sm text-[var(--muted-on-white)]">
              {report.address_text || `${report.latitude.toFixed(5)}, ${report.longitude.toFixed(5)}`}
            </p>
          </section>

          {report.ai && (report.ai.summary || report.ai.evidence_description) ? (
            <section className="card-surface flex flex-col gap-2 p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-heading text-lg font-bold">
                <Sparkles className="h-5 w-5 text-[var(--indigo)]" aria-hidden />
                What the AI saw
              </h2>
              <p className="w-fit rounded-full bg-[var(--soft-fill)] px-3 py-1 text-xs font-semibold text-[var(--muted-on-tint)]">
                AI suggestion (not verified)
              </p>
              {report.ai.summary ? (
                <p className="text-base text-[var(--ink)]">{report.ai.summary}</p>
              ) : null}
              {report.ai.evidence_description ? (
                <p className="text-sm text-[var(--muted-on-white)]">{report.ai.evidence_description}</p>
              ) : null}
            </section>
          ) : null}

          {report.resolution?.after_image_url && report.image_url ? (
            <section className="card-surface flex flex-col gap-3 p-5 sm:p-6">
              <h2 className="font-heading text-lg font-bold">Before and after</h2>
              <p className="text-sm text-[var(--muted-on-white)]">
                An admin confirmed this fix on{" "}
                {formatDate(report.resolution.decided_at ?? report.updated_at)}.
              </p>
              <BeforeAfterSlider
                beforeUrl={report.image_url}
                afterUrl={report.resolution.after_image_url}
                caption="Drag the handle or use the arrow keys to compare."
              />
            </section>
          ) : null}

          <section className="card-surface flex flex-col gap-3 p-5 sm:p-6">
            <h2 className="font-heading text-lg font-bold">What happened</h2>
            {report.history.length === 0 ? (
              <p className="text-sm text-[var(--muted-on-white)]">No history yet.</p>
            ) : (
              <ol className="flex flex-col gap-3">
                {report.history.map((entry, index) => (
                  <li key={`${entry.created_at}-${index}`} className="flex gap-3">
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--primary)]"
                      aria-hidden
                    />
                    <div>
                      <p className="text-sm font-semibold text-[var(--sidebar)]">
                        {entry.old_status ? `${STATUS_LABELS[entry.old_status]} → ` : ""}
                        {STATUS_LABELS[entry.new_status]}
                      </p>
                      <p className="text-xs text-[var(--muted-on-white)]">
                        {formatDate(entry.created_at)}
                        {entry.note ? ` · ${entry.note}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-5">
          <section className="card-surface flex flex-col gap-3 p-5">
            <h2 className="font-heading text-lg font-bold">Support this report</h2>
            <p className="flex items-center gap-1.5 text-sm text-[var(--muted-on-white)]">
              <Users className="h-4 w-4" aria-hidden />
              {support.supporters} {support.supporters === 1 ? "person says" : "people say"} me too
            </p>
            {report.is_owner ? (
              <p className="rounded-full bg-[var(--soft-fill)] px-2 py-1.5 text-center text-sm font-semibold text-[var(--muted-on-tint)]">
                This is your report
              </p>
            ) : open ? (
              <MeTooButton
                complaintId={report.id}
                initialCount={support.supporters}
                initialSupported={support.supported}
              />
            ) : (
              <p className="flex items-center gap-1.5 text-sm text-[var(--muted-on-white)]">
                <HandHeart className="h-4 w-4" aria-hidden />
                This report is closed.
              </p>
            )}
          </section>

          {report.priority_reasons ? (
            <section className="card-surface flex flex-col gap-2 p-5">
              <h2 className="font-heading text-lg font-bold">Priority</h2>
              <p className="font-heading text-3xl font-bold text-[var(--sidebar)]">
                {Math.round(report.priority_score)}
                <span className="text-sm font-medium text-[var(--muted-on-white)]"> / 100</span>
              </p>
              {report.priority_reasons.length > 0 ? (
                <ul className="mt-1 flex flex-wrap gap-1.5">
                  {report.priority_reasons.map((reason) => (
                    <li
                      key={reason.label}
                      className="rounded-full bg-[var(--soft-fill)] px-2.5 py-1 text-xs font-medium text-[var(--muted-on-tint)]"
                    >
                      {reason.label}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}

          {report.is_owner && report.can_edit ? (
            <Button asChild variant="outline">
              <Link href="/complaints">Edit from My Reports</Link>
            </Button>
          ) : null}

          {report.is_admin ? (
            <Button asChild variant="outline">
              <Link href={`/admin/complaints/${report.id}`}>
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
