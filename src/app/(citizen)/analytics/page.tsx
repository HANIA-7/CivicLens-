import { BarChart3, CircleCheck, Clock, FileText } from "lucide-react";
import { requireUser } from "@/server/guards";
import { getAnalytics } from "@/server/services/analytics";
import { StatCard, PageHeader, Notice } from "@/components/layout/page-parts";
import { StatusBadge } from "@/components/common/status-badge";
import { CategoryChart, StatusChart, TrendChart } from "@/components/charts/lazy-charts";
import { STATUSES, STATUS_LABELS } from "@/lib/constants";

export const metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  await requireUser();
  const analytics = await getAnalytics().catch(() => null);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="City data"
        title="Analytics"
        description="Read-only numbers from real reports. No names, addresses or private details are shown."
      />

      {!analytics ? (
        <Notice tone="danger">The statistics could not load. Refresh the page to try again.</Notice>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="All reports"
          value={analytics?.total ?? 0}
          icon={<FileText className="h-5 w-5" aria-hidden />}
        />
        <StatCard
          label="Open"
          value={analytics?.open ?? 0}
          icon={<BarChart3 className="h-5 w-5" aria-hidden />}
          tone="fixing"
        />
        <StatCard
          label="Being fixed"
          value={analytics?.byStatus.in_progress ?? 0}
          icon={<Clock className="h-5 w-5" aria-hidden />}
          tone="fixing"
        />
        <StatCard
          label="Fixed"
          value={analytics?.byStatus.resolved ?? 0}
          icon={<CircleCheck className="h-5 w-5" aria-hidden />}
          tone="fixed"
        />
      </div>

      <section className="card-surface grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5">
        {STATUSES.map((status) => (
          <div key={status} className="flex items-center justify-between gap-2 sm:flex-col sm:items-start">
            <StatusBadge status={status} />
            <p className="font-heading text-2xl font-bold text-[var(--sidebar)]">
              {analytics?.byStatus[status] ?? 0}
            </p>
            <span className="sr-only">{STATUS_LABELS[status]}</span>
          </div>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card-surface p-5">
          <h2 className="font-heading text-lg font-bold">Reports by category</h2>
          <CategoryChart data={analytics?.byCategory ?? []} />
        </section>
        <section className="card-surface p-5">
          <h2 className="font-heading text-lg font-bold">Reports by status</h2>
          <StatusChart
            data={
              analytics?.byStatus ?? {
                submitted: 0,
                under_review: 0,
                in_progress: 0,
                resolved: 0,
                rejected: 0,
              }
            }
          />
        </section>
        <section className="card-surface p-5 lg:col-span-2">
          <h2 className="font-heading text-lg font-bold">Last 30 days</h2>
          <TrendChart data={analytics?.trend ?? []} />
        </section>
      </div>

      <p className="text-sm text-[var(--muted-on-white)]">
        Average priority {analytics?.avgPriority ?? 0} · High priority open{" "}
        {analytics?.highPriority ?? 0} · New in 30 days {analytics?.last30Days ?? 0}
      </p>
    </div>
  );
}
