import Link from "next/link";
import { requireAdmin } from "@/server/guards";
import { listComplaints } from "@/server/services/complaint";
import { complaintFilterSchema, paginationSchema } from "@/validators/common";
import { PageHeader, Notice } from "@/components/layout/page-parts";
import { StatusBadge, CategoryTag } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABELS, STATUS_LABELS } from "@/lib/constants";
import { formatRelative } from "@/lib/utils";

export const metadata = { title: "All complaints" };
export const dynamic = "force-dynamic";

export default async function AdminAllReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const filters = complaintFilterSchema.parse({
    ...params,
    sort: params.sort === "priority" ? "priority" : "newest",
  });
  const pagination = paginationSchema.parse(params);

  const result = await listComplaints({ filters, pagination }).catch(() => null);

  function hrefFor(page: number) {
    const next = new URLSearchParams(params);
    next.set("page", String(page));
    return `/admin/reports?${next.toString()}`;
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Admin"
        title="All complaints"
        description="Every report, including closed ones. Newest first unless you choose priority."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/complaints">Open the priority queue</Link>
          </Button>
        }
      />

      {!result ? <Notice tone="danger">Reports could not load. Refresh the page.</Notice> : null}

      <form method="get" className="card-surface flex flex-wrap items-end gap-3 p-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="q" className="text-sm font-semibold text-[var(--sidebar)]">
            Search
          </label>
          <input
            id="q"
            name="q"
            defaultValue={params.q ?? ""}
            className="h-12 w-56 rounded-full border border-[var(--border-strong)] bg-white px-4 text-[15px]"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-sm font-semibold text-[var(--sidebar)]">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={params.status ?? ""}
            className="h-12 rounded-full border border-[var(--border-strong)] bg-white px-3 text-[15px]"
          >
            <option value="">All</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="category" className="text-sm font-semibold text-[var(--sidebar)]">
            Category
          </label>
          <select
            id="category"
            name="category"
            defaultValue={params.category ?? ""}
            className="h-12 rounded-full border border-[var(--border-strong)] bg-white px-3 text-[15px]"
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
          <label htmlFor="sort" className="text-sm font-semibold text-[var(--sidebar)]">
            Sort
          </label>
          <select
            id="sort"
            name="sort"
            defaultValue={params.sort ?? "newest"}
            className="h-12 rounded-full border border-[var(--border-strong)] bg-white px-3 text-[15px]"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="priority">Priority</option>
            <option value="severity">Severity</option>
          </select>
        </div>
        <Button type="submit" size="sm">
          Apply
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/reports">Clear</Link>
        </Button>
      </form>

      {result && result.items.length === 0 ? (
        <p className="card-surface px-5 py-10 text-center text-base text-[var(--muted-on-white)]">
          No report matches these filters.
        </p>
      ) : null}

      {result && result.items.length > 0 ? (
        <ul className="grid gap-3">
          {result.items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/admin/complaints/${item.id}`}
                className="card-surface card-lift flex flex-wrap items-center gap-3 p-4"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[var(--soft-fill)] font-heading text-base font-bold text-[var(--sidebar)]">
                  {Math.round(item.priority_score)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-heading text-base font-bold text-[var(--sidebar)]">
                    {item.title}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[var(--muted-on-white)]">
                    <CategoryTag category={item.category} />
                    {item.address_text ? <span>{item.address_text}</span> : null}
                    <span>{formatRelative(item.created_at)}</span>
                  </p>
                </div>
                <StatusBadge status={item.status} />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {result && result.totalPages > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <p className="text-[var(--muted-on-white)]">
            Page {result.page} of {result.totalPages} · {result.total} reports
          </p>
          <div className="flex gap-2">
            {result.page > 1 ? (
              <Button asChild variant="outline" size="sm">
                <Link href={hrefFor(result.page - 1)}>Previous</Link>
              </Button>
            ) : null}
            {result.page < result.totalPages ? (
              <Button asChild variant="outline" size="sm">
                <Link href={hrefFor(result.page + 1)}>Next</Link>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
