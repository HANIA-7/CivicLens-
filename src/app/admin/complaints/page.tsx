import Link from "next/link";
import { requireAdmin } from "@/server/guards";
import { listComplaints } from "@/server/services/complaint";
import { complaintFilterSchema, paginationSchema } from "@/validators/common";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge, SeverityBadge } from "@/components/common/status-badge";
import { formatRelative } from "@/lib/utils";
import { CATEGORY_LABELS, HIGH_PRIORITY_THRESHOLD, STATUSES, STATUS_LABELS } from "@/lib/constants";

export const metadata = { title: "All reports" };
export const dynamic = "force-dynamic";

export default async function AdminComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const filters = complaintFilterSchema.parse(params);
  const pagination = paginationSchema.parse(params);
  const result = await listComplaints({ filters, pagination });

  function buildQuery(patch: Record<string, string>) {
    const query = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (value) query.set(key, value);
      else query.delete(key);
    }
    return `/admin/complaints?${query.toString()}`;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold sm:text-3xl">All reports</h1>
          <p className="mt-1 text-sm text-[var(--muted-text)]">{result.total} record(s) match.</p>
        </div>
      </div>

      <form method="get" className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="q" className="text-xs font-medium text-[var(--muted-text)]">
            Search
          </label>
          <input
            id="q"
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Title or description"
            className="h-10 w-52 rounded-full border border-[var(--pale-mist)] bg-white px-4 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-xs font-medium text-[var(--muted-text)]">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={params.status ?? ""}
            className="h-10 rounded-full border border-[var(--pale-mist)] bg-white px-3 text-sm"
          >
            <option value="">All</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="category" className="text-xs font-medium text-[var(--muted-text)]">
            Category
          </label>
          <select
            id="category"
            name="category"
            defaultValue={params.category ?? ""}
            className="h-10 rounded-full border border-[var(--pale-mist)] bg-white px-3 text-sm"
          >
            <option value="">All</option>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="severity" className="text-xs font-medium text-[var(--muted-text)]">
            Severity
          </label>
          <select
            id="severity"
            name="severity"
            defaultValue={params.severity ?? ""}
            className="h-10 rounded-full border border-[var(--pale-mist)] bg-white px-3 text-sm"
          >
            <option value="">All</option>
            {["low", "medium", "high", "critical"].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="sort" className="text-xs font-medium text-[var(--muted-text)]">
            Sort
          </label>
          <select
            id="sort"
            name="sort"
            defaultValue={params.sort ?? "newest"}
            className="h-10 rounded-full border border-[var(--pale-mist)] bg-white px-3 text-sm"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="priority">Priority</option>
          </select>
        </div>
        <Button type="submit" size="sm">
          Apply
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/complaints">Clear</Link>
        </Button>
      </form>

      <Card>
        <CardContent className="p-0">
          {result.items.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="font-heading text-base font-semibold">No data yet</p>
              <p className="mt-1 text-sm text-[var(--muted-text)]">
                No report matches these filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-[var(--pale-mist)]/30 text-xs uppercase tracking-wide text-[var(--muted-text)]">
                  <tr>
                    <th className="px-4 py-3">Report</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Severity</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {result.items.map((item) => (
                    <tr key={item.id} className="border-t border-[var(--pale-mist)] hover:bg-[var(--pale-mist)]/15">
                      <td className="max-w-[280px] px-4 py-3">
                        <Link href={`/admin/complaints/${item.id}`} className="font-medium text-[var(--navy)] hover:underline">
                          {item.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--muted-text)]">
                        {CATEGORY_LABELS[item.category]}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3">
                        <SeverityBadge severity={item.severity} />
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {Math.round(item.priority_score)}
                        {item.priority_score >= HIGH_PRIORITY_THRESHOLD ? " · high" : ""}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--muted-text)]">
                        {formatRelative(item.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm">
        <p className="text-[var(--muted-text)]">
          Page {result.page} of {result.totalPages}
        </p>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={buildQuery({ page: String(Math.max(1, result.page - 1)) })}>Previous</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={buildQuery({ page: String(Math.min(result.totalPages, result.page + 1)) })}>
              Next
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
