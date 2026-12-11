import { requireAdmin } from "@/server/guards";
import { getAnalytics } from "@/server/services/analytics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryChart, StatusChart, TrendChart } from "@/components/charts/admin-charts";
import { CATEGORY_LABELS, SEVERITY_LABELS } from "@/lib/constants";
import type { Category, Severity } from "@/types";

export const metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  await requireAdmin();
  const analytics = await getAnalytics();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">Analytics</h1>
        <p className="mt-1 text-sm text-[var(--muted-text)]">
          Built only from reports that exist in the database.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wide text-[var(--muted-text)]">Last 30 days</p>
            <p className="mt-1 font-heading text-2xl font-bold text-[var(--navy)]">{analytics.last30Days}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wide text-[var(--muted-text)]">Resolved (30 days)</p>
            <p className="mt-1 font-heading text-2xl font-bold text-[var(--navy)]">
              {analytics.resolvedLast30Days}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wide text-[var(--muted-text)]">Average priority</p>
            <p className="mt-1 font-heading text-2xl font-bold text-[var(--navy)]">{analytics.avgPriority}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Category distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryChart data={analytics.byCategory} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Status distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <StatusChart data={analytics.byStatus} />
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>30-day trend</CardTitle>
          </CardHeader>
          <CardContent>
            <TrendChart data={analytics.trend} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Categories and severity</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
              By category
            </p>
            {analytics.byCategory.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--muted-text)]">No data yet.</p>
            ) : (
              <ul className="mt-2 text-sm">
                {analytics.byCategory.map((row) => (
                  <li key={row.category} className="flex justify-between border-b border-[var(--pale-mist)] py-1">
                    <span>{CATEGORY_LABELS[row.category as Category]}</span>
                    <span className="font-semibold">{row.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
              By severity
            </p>
            {analytics.severityDistribution.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--muted-text)]">No data yet.</p>
            ) : (
              <ul className="mt-2 text-sm">
                {analytics.severityDistribution.map((row) => (
                  <li key={row.severity} className="flex justify-between border-b border-[var(--pale-mist)] py-1">
                    <span>{SEVERITY_LABELS[row.severity as Severity] ?? row.severity}</span>
                    <span className="font-semibold">{row.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
