import { requireAdmin } from "@/server/guards";
import { getAnalytics } from "@/server/services/analytics";
import { getAiStatus } from "@/server/services/ai-status";
import { CategoryChart, StatusChart, TrendChart } from "@/components/charts/lazy-charts";
import { PageHeader, StatCard, Notice } from "@/components/layout/page-parts";
import { CATEGORY_LABELS, SEVERITY_LABELS } from "@/lib/constants";
import type { Category, Severity } from "@/types";

export const metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  await requireAdmin();
  const [analytics, aiStatus] = await Promise.all([
    getAnalytics().catch(() => null),
    getAiStatus(24).catch(() => null),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Admin analytics"
        title="Numbers you can trust"
        description="Every chart is built only from reports that exist in the database."
      />

      {!analytics ? (
        <Notice tone="danger">Statistics could not load. Refresh the page to try again.</Notice>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Reports (30 days)" value={analytics?.last30Days ?? 0} />
        <StatCard label="Fixed (30 days)" value={analytics?.resolvedLast30Days ?? 0} tone="fixed" />
        <StatCard label="Open now" value={analytics?.open ?? 0} tone="fixing" />
        <StatCard label="Average priority" value={analytics?.avgPriority ?? 0} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
          <h2 className="font-heading text-lg font-bold">Category distribution</h2>
          <CategoryChart data={analytics?.byCategory ?? []} />
        </section>
        <section className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
          <h2 className="font-heading text-lg font-bold">Status distribution</h2>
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
        <section className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5 lg:col-span-2">
          <h2 className="font-heading text-lg font-bold">30-day trend</h2>
          <TrendChart data={analytics?.trend ?? []} />
        </section>
      </div>

      <section className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
        <h2 className="font-heading text-lg font-bold">AI status (last 24 hours)</h2>
        <p className="mt-1 text-sm text-[var(--muted-text)]">
          Real calls from the AI usage log. A model that hits its quota is skipped until its block
          ends, then it is tried first again.
        </p>

        {!aiStatus ? (
          <p className="mt-3 text-base text-[var(--muted-text)]">
            The AI usage log could not be read. Refresh the page to try again.
          </p>
        ) : aiStatus.models.length === 0 ? (
          <p className="mt-3 text-base text-[var(--muted-text)]">
            No AI call in the last 24 hours.
          </p>
        ) : (
          <table className="mt-3 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-strong)] text-xs uppercase tracking-wide text-[var(--muted-text)]">
                <th className="py-2 pr-3 font-semibold">Model</th>
                <th className="py-2 pr-3 font-semibold">Calls</th>
                <th className="py-2 pr-3 font-semibold">Success</th>
                <th className="py-2 font-semibold">Failed</th>
              </tr>
            </thead>
            <tbody>
              {aiStatus.models.map((row) => (
                <tr key={row.model} className="border-b border-[var(--border-soft)]">
                  <td className="py-2 pr-3 font-semibold text-[var(--navy)]">{row.model}</td>
                  <td className="py-2 pr-3">{row.calls}</td>
                  <td className="py-2 pr-3">{row.successes}</td>
                  <td className="py-2">{row.failures}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {aiStatus && aiStatus.blocked.length > 0 ? (
          <div className="mt-4 rounded-2xl bg-[var(--warning-tint)] p-3">
            <p className="text-sm font-semibold text-[var(--warning-text)]">Currently blocked</p>
            <ul className="mt-1 flex flex-col gap-1 text-sm text-[var(--warning-text)]">
              {aiStatus.blocked.map((row) => (
                <li key={row.model}>
                  {row.model} until {new Date(row.blockedUntil).toLocaleString("en-IN")}
                </li>
              ))}
            </ul>
          </div>
        ) : aiStatus ? (
          <p className="mt-3 rounded-2xl bg-[var(--success-tint)] px-3 py-2 text-sm font-semibold text-[var(--success-text)]">
            No blocked model right now: the first choice is in use.
          </p>
        ) : null}
      </section>

      <section className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
        <h2 className="font-heading text-lg font-bold">Category and severity</h2>
        <div className="mt-3 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted-text)]">
              By category
            </p>
            {!analytics || analytics.byCategory.length === 0 ? (
              <p className="mt-2 text-base text-[var(--muted-text)]">No data yet.</p>
            ) : (
              <ul className="mt-2 text-base">
                {analytics.byCategory.map((row) => (
                  <li
                    key={row.category}
                    className="flex justify-between border-b border-[var(--border-soft)] py-1.5"
                  >
                    <span>{CATEGORY_LABELS[row.category as Category]}</span>
                    <span className="font-semibold text-[var(--navy)]">{row.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted-text)]">
              By severity
            </p>
            {!analytics || analytics.severityDistribution.length === 0 ? (
              <p className="mt-2 text-base text-[var(--muted-text)]">No data yet.</p>
            ) : (
              <ul className="mt-2 text-base">
                {analytics.severityDistribution.map((row) => (
                  <li
                    key={row.severity}
                    className="flex justify-between border-b border-[var(--border-soft)] py-1.5"
                  >
                    <span>{SEVERITY_LABELS[row.severity as Severity] ?? row.severity}</span>
                    <span className="font-semibold text-[var(--navy)]">{row.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
