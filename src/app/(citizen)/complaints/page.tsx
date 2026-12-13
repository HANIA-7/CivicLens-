import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { Camera } from "lucide-react";
import { requireUser } from "@/server/guards";
import { listComplaints } from "@/server/services/complaint";
import { complaintFilterSchema, paginationSchema } from "@/validators/common";
import { Button } from "@/components/ui/button";
import { Skeleton, EmptyState } from "@/components/ui/badge";
import { StatusBadge, CategoryTag } from "@/components/common/status-badge";
import { ProgressTracker } from "@/components/common/progress-tracker";
import { PageHeader } from "@/components/layout/page-parts";
import { formatRelative } from "@/lib/utils";
import { CATEGORY_LABELS, STATUSES, STATUS_LABELS } from "@/lib/constants";

export const metadata = { title: "My reports" };
export const dynamic = "force-dynamic";

async function ListContent({ searchParams }: { searchParams: Record<string, string> }) {
  const user = await requireUser();
  const filters = complaintFilterSchema.parse(searchParams);
  const pagination = paginationSchema.parse(searchParams);

  let result;
  try {
    result = await listComplaints({ filters, pagination, userId: user.id });
  } catch {
    return (
      <EmptyState
        title="Your reports could not load"
        description="Please refresh the page. Your reports are safe."
      />
    );
  }

  if (result.items.length === 0) {
    return (
      <EmptyState
        title="No reports found"
        description="Nothing matches this filter yet. Try clearing it, or report a new problem."
        action={
          <Button asChild variant="action">
            <Link href="/report">
              <Camera aria-hidden />
              Report a problem
            </Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid grid-cols-1 gap-4">
        {result.items.map((item) => (
          <li key={item.id}>
            <Link
              href={`/complaints/${item.id}`}
              className="flex min-w-0 flex-col gap-4 overflow-hidden rounded-[20px] border border-[var(--border-strong)] bg-white p-4 transition-colors hover:border-[var(--slate)] sm:flex-row sm:items-center"
            >
              {item.image_url ? (
                <div className="relative h-40 w-full shrink-0 overflow-hidden rounded-2xl bg-[var(--soft-fill)] sm:h-24 sm:w-32">
                  <Image
                    src={item.image_url}
                    alt={`Photo of ${item.title}`}
                    fill
                    sizes="(max-width: 640px) 100vw, 128px"
                    className="object-cover"
                    loading="lazy"
                  />
                </div>
              ) : (
                <div className="hidden h-24 w-32 place-items-center rounded-2xl bg-[var(--soft-fill)] text-xs text-[var(--muted-text)] sm:grid">
                  No photo
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CategoryTag category={item.category} />
                  <span className="text-sm text-[var(--muted-text)]">
                    {formatRelative(item.created_at)}
                  </span>
                </div>
                <p className="mt-1 truncate font-heading text-base font-bold text-[var(--navy)]">
                  {item.title}
                </p>
                <p className="text-sm text-[var(--muted-text)]">
                  Priority {Math.round(item.priority_score)} / 100
                  {item.supporters_count > 0 ? ` · ${item.supporters_count} me too` : ""}
                </p>
                <div className="mt-3 max-w-sm">
                  <ProgressTracker status={item.status} createdAt={item.created_at} compact />
                </div>
              </div>
              <div className="shrink-0">
                <StatusBadge status={item.status} />
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {result.totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          <p className="text-[var(--muted-text)]">
            Page {result.page} of {result.totalPages}
          </p>
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={`/complaints?page=${Math.max(1, result.page - 1)}`}>Previous</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={`/complaints?page=${Math.min(result.totalPages, result.page + 1)}`}>
                Next
              </Link>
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
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="My reports"
        title="Your reports"
        description="Reports you sent. Other signed-in people can read them in Community Reports."
        action={
          <Button asChild variant="action">
            <Link href="/report">
              <Camera aria-hidden />
              Report a problem
            </Link>
          </Button>
        }
      />

      <form className="flex flex-wrap items-end gap-2" method="get">
        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-sm font-semibold text-[var(--slate)]">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={params.status ?? ""}
            className="min-h-11 rounded-full border-2 border-[var(--border-strong)] bg-white px-4 text-sm"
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
            className="min-h-11 rounded-full border-2 border-[var(--border-strong)] bg-white px-4 text-sm"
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
