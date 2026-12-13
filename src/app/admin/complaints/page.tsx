import Link from "next/link";
import { requireAdmin } from "@/server/guards";
import { listComplaints } from "@/server/services/complaint";
import { complaintFilterSchema, paginationSchema } from "@/validators/common";
import { Button } from "@/components/ui/button";
import { StatusBadge, SeverityBadge, CategoryTag, UrgentBadge } from "@/components/common/status-badge";
import { PageHeader, Notice } from "@/components/layout/page-parts";
import { formatRelative } from "@/lib/utils";
import {
  CATEGORY_LABELS,
  SEVERITIES,
  SEVERITY_LABELS,
  STATUSES,
  STATUS_LABELS,
} from "@/lib/constants";
import { priorityReasons } from "@/lib/priority";

export const metadata = { title: "Fix these first" };
export const dynamic = "force-dynamic";

export default async function AdminComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const isQueue = !params.sort || params.sort === "priority";
  const filters = complaintFilterSchema.parse({
    ...params,
    sort: params.sort ?? "priority",
  });
  const pagination = paginationSchema.parse(params);

  let result = null;
  try {
    result = await listComplaints({ filters, pagination, includePhoneFlag: true });
  } catch {
    result = null;
  }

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
      <PageHeader
        eyebrow="Admin queue"
        title={isQueue ? "Fix these first" : "All reports"}
        description={
          isQueue
            ? "Highest priority first: score, then severity, then the newest report."
            : `${result?.total ?? 0} report(s) match these filters.`
        }
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={isQueue ? "/admin/complaints?sort=newest" : "/admin/complaints"}>
              {isQueue ? "See newest instead" : "Back to priority queue"}
            </Link>
          </Button>
        }
      />

      {!result ? (
        <Notice tone="danger">Reports could not load. Refresh the page to try again.</Notice>
      ) : null}

      <form method="get" className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="sort" value={params.sort ?? "priority"} />
        <div className="flex flex-col gap-1">
          <label htmlFor="q" className="text-sm font-semibold text-[var(--slate)]">
            Search
          </label>
          <input
            id="q"
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Title or description"
            className="min-h-11 w-52 rounded-full border-2 border-[var(--border-strong)] bg-white px-4 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-sm font-semibold text-[var(--slate)]">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={params.status ?? ""}
            className="min-h-11 rounded-full border-2 border-[var(--border-strong)] bg-white px-3 text-sm"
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
          <label htmlFor="category" className="text-sm font-semibold text-[var(--slate)]">
            Category
          </label>
          <select
            id="category"
            name="category"
            defaultValue={params.category ?? ""}
            className="min-h-11 rounded-full border-2 border-[var(--border-strong)] bg-white px-3 text-sm"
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
          <label htmlFor="severity" className="text-sm font-semibold text-[var(--slate)]">
            Severity
          </label>
          <select
            id="severity"
            name="severity"
            defaultValue={params.severity ?? ""}
            className="min-h-11 rounded-full border-2 border-[var(--border-strong)] bg-white px-3 text-sm"
          >
            <option value="">All</option>
            {SEVERITIES.map((value) => (
              <option key={value} value={value}>
                {SEVERITY_LABELS[value]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="sort" className="text-sm font-semibold text-[var(--slate)]">
            Sort
          </label>
          <select
            id="sort"
            name="sort"
            defaultValue={params.sort ?? "priority"}
            className="min-h-11 rounded-full border-2 border-[var(--border-strong)] bg-white px-3 text-sm"
          >
            <option value="priority">Priority queue</option>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="severity">Severity</option>
          </select>
        </div>
        <Button type="submit" size="sm">
          Apply
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/complaints">Clear</Link>
        </Button>
      </form>

      {result && result.items.length === 0 ? (
        <div className="rounded-[20px] border-2 border-dashed border-[var(--border-strong)] bg-white px-5 py-12 text-center">
          <p className="font-heading text-lg font-bold">No report matches</p>
          <p className="mt-1 text-base text-[var(--muted-text)]">
            Clear the filters or wait for new reports.
          </p>
        </div>
      ) : null}

      {result && result.items.length > 0 ? (
        <ul className="grid gap-3">
          {result.items.map((item) => {
            const reasons = priorityReasons(item.priority_breakdown);
            return (
              <li key={item.id}>
                <Link
                  href={`/admin/complaints/${item.id}`}
                  className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-strong)] bg-white p-4 transition-colors hover:border-[var(--slate)] lg:flex-row lg:items-center"
                >
                  <div className="flex w-full items-center gap-3 lg:w-40 lg:shrink-0">
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[var(--navy)] font-heading text-xl font-bold text-white">
                      {Math.round(item.priority_score)}
                    </span>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted-text)]">
                        Priority
                      </p>
                      <p className="text-sm font-semibold text-[var(--navy)]">
                        {item.supporters_count} me too
                      </p>
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-heading text-base font-bold text-[var(--navy)]">
                      {item.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <CategoryTag category={item.category} />
                      <StatusBadge status={item.status} />
                      <SeverityBadge severity={item.severity} />
                      <UrgentBadge
                        status={item.status}
                        priorityScore={item.priority_score}
                        severity={item.severity}
                      />
                      <span className="text-sm text-[var(--muted-text)]">
                        {formatRelative(item.created_at)}
                      </span>
                      <span
                        className={
                          item.reporter_phone_provided
                            ? "rounded-full bg-[var(--success-tint)] px-2.5 py-1 text-xs font-semibold text-[var(--success-text)]"
                            : "rounded-full bg-[var(--warning-tint)] px-2.5 py-1 text-xs font-semibold text-[var(--warning-text)]"
                        }
                      >
                        {item.reporter_phone_provided ? "Phone provided" : "No phone"}
                      </span>
                    </div>
                    {reasons.length > 0 ? (
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {reasons.slice(0, 4).map((reason) => (
                          <li
                            key={reason.label}
                            className="rounded-full bg-[var(--page)] px-2.5 py-1 text-xs font-medium text-[var(--body-text)]"
                          >
                            {reason.label}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}

      {result && result.totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          <p className="text-[var(--muted-text)]">
            Page {result.page} of {result.totalPages} · {result.total} reports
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
      ) : null}
    </div>
  );
}
