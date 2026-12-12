import Link from "next/link";
import { ArrowRight, CircleCheck, Clock, FileText } from "lucide-react";
import { requireAdmin } from "@/server/guards";
import { getAnalytics } from "@/server/services/analytics";
import { getDashboardStats } from "@/server/services/dashboard";
import { WelcomeBanner } from "@/components/dashboard/welcome-banner";
import { DashboardStatCard } from "@/components/dashboard/stat-card";
import { civicHotspots } from "@/server/services/geospatial";
import { listComplaints } from "@/server/services/complaint";
import { StatusBadge, CategoryTag } from "@/components/common/status-badge";
import { Notice } from "@/components/layout/page-parts";
import { CategoryChart, StatusChart, TrendChart } from "@/components/charts/lazy-charts";
import { Button } from "@/components/ui/button";
import { formatRelative } from "@/lib/utils";
import { HOTSPOT_MIN_REPORTS, CATEGORY_LABELS } from "@/lib/constants";
import { priorityReasons } from "@/lib/priority";

export const metadata = { title: "Admin overview" };
export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const admin = await requireAdmin();
  const adminName = admin.fullName.split(" ")[0] || "there";

  const [analytics, cityStats, hotspots, queue] = await Promise.all([
    getAnalytics().catch(() => null),
    getDashboardStats({ userId: null, days: 30 }).catch(() => null),
    civicHotspots({ minReports: HOTSPOT_MIN_REPORTS }).catch(() => []),
    listComplaints({
      filters: { sort: "priority" },
      pagination: { page: 1, pageSize: 5 },
    }).catch(() => null),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <WelcomeBanner firstName={adminName} />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold">What needs attention</h2>
          <p className="text-sm text-[var(--muted-on-white)]">
            Every number comes from real reports in the database. Nothing is estimated.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/complaints">
            <ArrowRight aria-hidden />
            Open the queue
          </Link>
        </Button>
      </div>

      {!analytics ? (
        <Notice tone="danger">
          The statistics could not load. Refresh the page to try again.
        </Notice>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardStatCard
          label="Total Reports"
          value={cityStats?.total.value ?? analytics?.total ?? 0}
          previous={cityStats?.total.previous ?? 0}
          daily={cityStats?.total.daily ?? []}
          tone="blue"
          icon={<FileText className="h-5 w-5" aria-hidden />}
        />
        <DashboardStatCard
          label="Resolved"
          value={cityStats?.resolved.value ?? analytics?.byStatus.resolved ?? 0}
          previous={cityStats?.resolved.previous ?? 0}
          daily={cityStats?.resolved.daily ?? []}
          tone="green"
          icon={<CircleCheck className="h-5 w-5" aria-hidden />}
        />
        <DashboardStatCard
          label="In Progress"
          value={cityStats?.inProgress.value ?? analytics?.byStatus.in_progress ?? 0}
          previous={cityStats?.inProgress.previous ?? 0}
          daily={cityStats?.inProgress.daily ?? []}
          tone="orange"
          icon={<Clock className="h-5 w-5" aria-hidden />}
        />
        <DashboardStatCard
          label="This Week"
          value={cityStats?.thisWeek.value ?? analytics?.last30Days ?? 0}
          previous={cityStats?.thisWeek.previous ?? 0}
          daily={cityStats?.thisWeek.daily ?? []}
          tone="indigo"
          icon={<FileText className="h-5 w-5" aria-hidden />}
        />
      </div>

      <section className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-heading text-lg font-bold">Fix these first</h2>
            <p className="text-sm text-[var(--muted-text)]">
              Sorted by priority score, then severity, then the newest.
            </p>
          </div>
          <Link
            href="/admin/complaints"
            className="text-sm font-semibold text-[var(--navy)] underline underline-offset-4"
          >
            See the full queue
          </Link>
        </div>

        {!queue || queue.items.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-[var(--border-strong)] px-4 py-6 text-base text-[var(--muted-text)]">
            No reports yet. The queue fills as citizens report problems.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-[var(--border-soft)]">
            {queue.items.map((item, index) => (
              <li key={item.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--navy)] font-heading text-base font-bold text-white">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/admin/complaints/${item.id}`}
                    className="font-heading text-base font-bold text-[var(--navy)] hover:underline"
                  >
                    {item.title}
                  </Link>
                  <p className="flex flex-wrap items-center gap-2 text-sm text-[var(--muted-text)]">
                    <CategoryTag category={item.category} />
                    <span>{formatRelative(item.created_at)}</span>
                    <span>Score {Math.round(item.priority_score)}</span>
                    {item.supporters_count > 0 ? <span>{item.supporters_count} me too</span> : null}
                  </p>
                  <ul className="mt-1 flex flex-wrap gap-1.5">
                    {priorityReasons(item.priority_breakdown)
                      .slice(0, 3)
                      .map((reason) => (
                        <li
                          key={reason.label}
                          className="rounded-full bg-[var(--page)] px-2.5 py-0.5 text-xs font-medium text-[var(--body-text)]"
                        >
                          {reason.label}
                        </li>
                      ))}
                  </ul>
                </div>
                <StatusBadge status={item.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
          <h2 className="font-heading text-lg font-bold">By category</h2>
          <CategoryChart data={analytics?.byCategory ?? []} />
        </section>
        <section className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
          <h2 className="font-heading text-lg font-bold">By status</h2>
          <StatusChart data={analytics?.byStatus ?? { submitted: 0, under_review: 0, in_progress: 0, resolved: 0, rejected: 0 }} />
        </section>
        <section className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5 lg:col-span-2">
          <h2 className="font-heading text-lg font-bold">Reports in the last 30 days</h2>
          <TrendChart data={analytics?.trend ?? []} />
        </section>
      </div>

      <section className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
        <h2 className="font-heading text-lg font-bold">Civic hotspots</h2>
        {hotspots.length === 0 ? (
          <p className="mt-2 rounded-2xl border-2 border-dashed border-[var(--border-strong)] px-4 py-5 text-base text-[var(--muted-text)]">
            Needs at least {HOTSPOT_MIN_REPORTS} nearby reports within 300 m in the last 90 days.
          </p>
        ) : (
          <div className="mt-2 grid gap-2">
            {hotspots.slice(0, 6).map((hotspot) => {
              const top = Object.entries(hotspot.category_counts).sort((a, b) => b[1] - a[1])[0];
              return (
                <div
                  key={hotspot.cluster_id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--page)] px-4 py-3"
                >
                  <p className="text-sm font-semibold text-[var(--navy)]">
                    {top ? CATEGORY_LABELS[top[0] as keyof typeof CATEGORY_LABELS] ?? "Other" : "Area"}
                    <span className="ml-2 font-normal text-[var(--muted-text)]">
                      {hotspot.latitude.toFixed(4)}, {hotspot.longitude.toFixed(4)}
                    </span>
                  </p>
                  <p className="text-sm text-[var(--muted-text)]">
                    <strong className="text-[var(--navy)]">{hotspot.report_count}</strong> reports ·
                    latest {formatRelative(hotspot.latest_report)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
        <h2 className="font-heading text-lg font-bold">Recent activity</h2>
        {!analytics || analytics.recent.length === 0 ? (
          <p className="mt-2 text-base text-[var(--muted-text)]">No data yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-[var(--border-soft)]">
            {analytics.recent.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                <Link
                  href={`/admin/complaints/${item.id}`}
                  className="truncate text-sm font-semibold text-[var(--navy)] hover:underline"
                >
                  {item.title}
                </Link>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs text-[var(--muted-text)]">
                    {formatRelative(item.created_at)}
                  </span>
                  <StatusBadge status={item.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
