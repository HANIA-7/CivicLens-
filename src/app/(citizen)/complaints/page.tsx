import Link from "next/link";
import { requireUser } from "@/server/guards";
import { listComplaints } from "@/server/services/complaint";
import { complaintFilterSchema, paginationSchema } from "@/validators/common";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton, EmptyState } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge, SeverityBadge, CategoryLabel } from "@/components/common/status-badge";
import { formatRelative } from "@/lib/utils";
import { CATEGORY_LABELS, STATUSES, STATUS_LABELS } from "@/lib/constants";
import { Suspense } from "react";

export const metadata = { title: "My reports" };
export const dynamic = "force-dynamic";

async function ListContent({ searchParams }: { searchParams: Record<string, string> }) {
  const user = await requireUser();
  const filters = complaintFilterSchema.parse(searchParams);
  const pagination = paginationSchema.parse(searchParams);
  const result = await listComplaints({ filters, pagination, userId: user.id });

  if (result.items.length === 0) {
    return (
      <EmptyState
        title="No reports found"
        description="Nothing matches this filter yet. Try clearing it, or report a new issue."
        action={
          <Button asChild size="sm">
            <Link href="/report">Report an issue</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid gap-4">
        {result.items.map((item) => (
          <li key={item.id}>
            <Card className="transition-shadow hover:shadow-[0_16px_36px_-26px_rgba(31,52,80,0.7)]">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5">
                {item.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.image_url}
                    alt={`Photo of ${item.title}`}
                    className="h-36 w-full rounded-xl object-cover sm:h-20 sm:w-28"
                    loading="lazy"
                  />
                ) : (
                  <div className="hidden h-20 w-28 place-items-center rounded-xl bg-[var(--pale-mist)]/50 text-xs text-[var(--muted-text)] sm:grid">
                    No photo
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <Link href={`/complaints/${item.id}`} className="font-heading text-base font-semibold text-[var(--navy)] hover:underline">
                    {item.title}
                  </Link>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--muted-text)]">
                    <CategoryLabel category={item.category} />
                    <span aria-hidden>·</span>
                    <span>{formatRelative(item.created_at)}</span>
                    <span aria-hidden>·</span>
                    <span>Priority {Math.round(item.priority_score)}</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <SeverityBadge severity={item.severity} />
                  <StatusBadge status={item.status} />
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      {result.totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          <p className="text-[var(--muted-text)]">
            Page {result.page} of {result.totalPages}
          </p>
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm" aria-disabled={result.page <= 1}>
              <Link href={`/complaints?page=${Math.max(1, result.page - 1)}`}>Previous</Link>
            </Button>
            <Button asChild variant="outline" size="sm" aria-disabled={result.page >= result.totalPages}>
              <Link href={`/complaints?page=${Math.min(result.totalPages, result.page + 1)}`}>Next</Link>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default async function ComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = await searchParams;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold sm:text-3xl">My reports</h1>
          <p className="mt-1 text-sm text-[var(--muted-text)]">
            Only your reports appear here, and only you and admins can open them.
          </p>
        </div>
        <Button asChild>
          <Link href="/report">Report an issue</Link>
        </Button>
      </div>

      <form className="flex flex-wrap items-end gap-2" method="get">
        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-xs font-medium text-[var(--muted-text)]">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={params.status ?? ""}
            className="h-10 rounded-full border border-[var(--pale-mist)] bg-white px-4 text-sm"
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
            className="h-10 rounded-full border border-[var(--pale-mist)] bg-white px-4 text-sm"
          >
            <option value="">All</option>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <Button type="submit" size="sm">
            Apply
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/complaints">Clear</Link>
          </Button>
        </div>
      </form>

      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <ListContent searchParams={params} />
      </Suspense>
    </div>
  );
}
