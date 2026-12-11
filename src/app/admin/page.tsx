import Link from "next/link";
import { requireAdmin } from "@/server/guards";
import { getDashboardSummary } from "@/server/services/analytics";
import { civicHotspots } from "@/server/services/geospatial";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/badge";
import { StatusBadge } from "@/components/common/status-badge";
import { CategoryChart, StatusChart, TrendChart } from "@/components/charts/admin-charts";
import { getAnalytics } from "@/server/services/analytics";
import { formatRelative } from "@/lib/utils";
import { HOTSPOT_MIN_REPORTS } from "@/lib/constants";

export const metadata = { title: "Admin overview" };
export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  await requireAdmin();
  const [summary, analytics, hotspots] = await Promise.all([
    getDashboardSummary(),
    getAnalytics(),
    civicHotspots({ minReports: HOTSPOT_MIN_REPORTS }).catch(() => []),
  ]);

  const cards = [
    { label: "Total reports", value: summary.total },
    { label: "Submitted", value: summary.byStatus.submitted },
    { label: "Under review", value: summary.byStatus.under_review },
    { label: "In progress", value: summary.byStatus.in_progress },
    { label: "Resolved", value: summary.byStatus.resolved },
    { label: "Rejected", value: summary.byStatus.rejected },
    { label: "High priority", value: summary.highPriority },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">Overview</h1>
        <p className="mt-1 text-sm text-[var(--muted-text)]">
          All numbers come from reports in the database. Nothing is estimated.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardContent className="p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
                {card.label}
              </p>
              <p className="mt-1 font-heading text-2xl font-bold text-[var(--navy)]">{card.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>By category</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryChart data={analytics.byCategory} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>By status</CardTitle>
          </CardHeader>
          <CardContent>
            <StatusChart data={summary.byStatus} />
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Reports in the last 30 days</CardTitle>
          </CardHeader>
          <CardContent>
            <TrendChart data={analytics.trend} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Civic hotspots</CardTitle>
        </CardHeader>
        <CardContent>
          {hotspots.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--pale-mist)] px-4 py-6 text-sm text-[var(--muted-text)]">
              No data yet. Hotspots appear when {HOTSPOT_MIN_REPORTS} or more reports cluster within
              300 m in the last 90 days.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-xs uppercase tracking-wide text-[var(--muted-text)]">
                    <th className="px-2 py-2">Area centre</th>
                    <th className="px-2 py-2">Reports</th>
                    <th className="px-2 py-2">Top category</th>
                    <th className="px-2 py-2">Latest</th>
                  </tr>
                </thead>
                <tbody>
                  {hotspots.slice(0, 8).map((hotspot) => {
                    const top = Object.entries(hotspot.category_counts).sort((a, b) => b[1] - a[1])[0];
                    return (
                      <tr key={hotspot.cluster_id} className="border-t border-[var(--pale-mist)]">
                        <td className="px-2 py-2 text-xs">
                          {hotspot.latitude.toFixed(4)}, {hotspot.longitude.toFixed(4)}
                        </td>
                        <td className="px-2 py-2 font-semibold">{hotspot.report_count}</td>
                        <td className="px-2 py-2 text-xs">{top ? top[0].replace(/_/g, " ") : "—"}</td>
                        <td className="px-2 py-2 text-xs">{formatRelative(hotspot.latest_report)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Latest reports</CardTitle>
        </CardHeader>
        <CardContent>
          {summary.recent.length === 0 ? (
            <p className="text-sm text-[var(--muted-text)]">No data yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--pale-mist)]">
              {summary.recent.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                  <Link href={`/admin/complaints/${item.id}`} className="truncate text-sm font-medium text-[var(--navy)] hover:underline">
                    {item.title}
                  </Link>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs text-[var(--muted-text)]">{formatRelative(item.created_at)}</span>
                    <StatusBadge status={item.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Skeleton className="hidden" />
    </div>
  );
}
