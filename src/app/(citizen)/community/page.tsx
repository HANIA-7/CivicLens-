import Link from "next/link";
import Image from "next/image";
import { ChevronRight, ImageOff, Users } from "lucide-react";
import { requireUser } from "@/server/guards";
import { communityQuerySchema, listCommunityReports } from "@/server/services/community";
import { CategoryTag, StatusBadge, UrgentBadge } from "@/components/common/status-badge";
import { PageHeader, Notice } from "@/components/layout/page-parts";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABELS, STATUS_LABELS } from "@/lib/constants";
import { formatRelative } from "@/lib/utils";

export const metadata = { title: "Community Reports" };
export const dynamic = "force-dynamic";

export default async function CommunityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const raw = await searchParams;
  const flat = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  ) as Record<string, string>;

  const query = communityQuerySchema.safeParse(flat);
  const parsed = query.success ? query.data : communityQuerySchema.parse({});
  const result = await listCommunityReports(parsed).catch(() => null);

  function pageHref(page: number) {
    const next = new URLSearchParams();
    if (parsed.q) next.set("q", parsed.q);
    if (parsed.category) next.set("category", parsed.category);
    if (parsed.status) next.set("status", parsed.status);
    if (parsed.sort) next.set("sort", parsed.sort);
    next.set("page", String(page));
    return `/community?${next.toString()}`;
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Community"
        title="Community Reports"
        description="Every report from other citizens, newest first. Open one to see the photo, the status and to say Me too."
      />

      {!result ? <Notice tone="danger">The community list could not load. Refresh the page.</Notice> : null}

      <form method="get" className="card-surface flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label htmlFor="q" className="text-sm font-semibold text-[var(--sidebar)]">
            Search
          </label>
          <input
            id="q"
            name="q"
            defaultValue={parsed.q ?? ""}
            placeholder="Title, description or place"
            className="h-12 w-full rounded-full border border-[var(--border-strong)] bg-white px-4 text-[15px]"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="category" className="text-sm font-semibold text-[var(--sidebar)]">
            Category
          </label>
          <select
            id="category"
            name="category"
            defaultValue={parsed.category ?? ""}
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
          <label htmlFor="status" className="text-sm font-semibold text-[var(--sidebar)]">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={parsed.status ?? ""}
            className="h-12 rounded-full border border-[var(--border-strong)] bg-white px-3 text-[15px]"
          >
            <option value="">All</option>
            {Object.entries(STATUS_LABELS)
              .filter(([value]) => value !== "rejected")
              .map(([value, label]) => (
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
            defaultValue={parsed.sort}
            className="h-12 rounded-full border border-[var(--border-strong)] bg-white px-3 text-[15px]"
          >
            <option value="newest">Newest</option>
            <option value="supported">Most supported</option>
            <option value="priority">Highest priority</option>
          </select>
        </div>
        <Button type="submit">Apply</Button>
      </form>

      {result && result.items.length === 0 ? (
        <div className="card-surface px-6 py-12 text-center">
          <Users className="mx-auto h-8 w-8 text-[var(--primary)]" aria-hidden />
          <p className="mt-2 font-heading text-lg font-bold">No report matches</p>
          <p className="mt-1 text-base text-[var(--muted-on-white)]">
            Try another word, category or status.
          </p>
        </div>
      ) : null}

      {result && result.items.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {result.items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/complaints/${item.id}`}
                className="card-surface card-lift flex h-full flex-col overflow-hidden"
              >
                {item.image_url ? (
                  <div className="relative h-40 w-full bg-[var(--soft-fill)]">
                    <Image
                      src={item.image_url}
                      alt={`Photo of ${item.title}`}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
                      className="object-cover"
                      loading="lazy"
                    />
                  </div>
                ) : (
                  <div className="grid h-40 w-full place-items-center bg-[var(--soft-fill)] text-[var(--muted-on-tint)]">
                    <ImageOff className="h-7 w-7" aria-hidden />
                  </div>
                )}
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex flex-wrap gap-1.5">
                    <CategoryTag category={item.category} />
                    <StatusBadge status={item.status} />
                    <UrgentBadge
                      status={item.status}
                      priorityScore={item.priority_score}
                      severity={item.severity}
                    />
                  </div>
                  <p className="font-heading text-base font-bold text-[var(--sidebar)]">{item.title}</p>
                  <p className="text-sm text-[var(--muted-on-white)]">
                    {item.address_text || "Place not named"} · {formatRelative(item.created_at)}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-sm text-[var(--muted-on-white)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-4 w-4" aria-hidden />
                      {item.supporters_count} me too
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--primary)]">
                      Open <ChevronRight className="h-4 w-4" aria-hidden />
                    </span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {result && result.totalPages > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-[var(--muted-on-white)]">
            Page {result.page} of {result.totalPages} · {result.total} reports
          </p>
          <div className="flex gap-2">
            {result.page > 1 ? (
              <Button asChild variant="outline" size="sm">
                <Link href={pageHref(result.page - 1)}>Previous</Link>
              </Button>
            ) : null}
            {result.page < result.totalPages ? (
              <Button asChild variant="outline" size="sm">
                <Link href={pageHref(result.page + 1)}>Next</Link>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
