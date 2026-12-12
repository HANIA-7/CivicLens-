import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Camera, CircleCheck, Clock, FileText, ListChecks, Wrench } from "lucide-react";
import { requireUser } from "@/server/guards";
import { listComplaints } from "@/server/services/complaint";
import { getCitizenCounts } from "@/server/services/counts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/badge";
import { StatusBadge, CategoryTag } from "@/components/common/status-badge";
import { ProgressTracker } from "@/components/common/progress-tracker";
import { StatCard, PageHeader, Notice } from "@/components/layout/page-parts";
import { formatRelative } from "@/lib/utils";

export const metadata = { title: "Home" };
export const dynamic = "force-dynamic";

async function DashboardContent() {
  const user = await requireUser();

  const [counts, recent] = await Promise.all([
    getCitizenCounts(user.id).catch(() => null),
    listComplaints({
      filters: { sort: "newest" },
      pagination: { page: 1, pageSize: 5 },
      userId: user.id,
    }).catch(() => null),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Your CivicLens"
        title={`Hello, ${user.fullName.split(" ")[0]}`}
        description="Your reports and what is happening with them."
        action={
          <Button asChild variant="action" size="lg">
            <Link href="/report">
              <Camera aria-hidden />
              Report a problem
            </Link>
          </Button>
        }
      />

      {!counts || !recent ? (
        <Notice tone="warning">
          Some of your numbers could not load. Pull to refresh or try again in a moment.
        </Notice>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="All reports"
          value={counts?.total ?? 0}
          icon={<FileText className="h-5 w-5" aria-hidden />}
          hint="Reports you sent"
        />
        <StatCard
          label="Being fixed"
          value={counts?.byStatus.in_progress ?? 0}
          icon={<Wrench className="h-5 w-5" aria-hidden />}
          tone="fixing"
          hint="Work started"
        />
        <StatCard
          label="Fixed"
          value={counts?.fixed ?? 0}
          icon={<CircleCheck className="h-5 w-5" aria-hidden />}
          tone="fixed"
          hint="Closed as fixed"
        />
        <StatCard
          label="Waiting"
          value={counts?.waiting ?? 0}
          icon={<Clock className="h-5 w-5" aria-hidden />}
          hint="Reported or under review"
        />
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-heading text-lg font-bold">Recent reports</h2>
          <Link
            href="/complaints"
            className="flex items-center gap-1 text-sm font-semibold text-[var(--navy)] underline underline-offset-4"
          >
            See all
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        {!recent || recent.items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[20px] border-2 border-dashed border-[var(--border-strong)] bg-white px-6 py-12 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-[var(--soft-fill)] text-[var(--navy)]">
              <ListChecks className="h-7 w-7" aria-hidden />
            </span>
            <p className="font-heading text-lg font-bold">No reports yet</p>
            <p className="max-w-sm text-base text-[var(--muted-text)]">
              Start with a photo of something that needs attention near you.
            </p>
            <Button asChild variant="action">
              <Link href="/report">Report your first problem</Link>
            </Button>
          </div>
        ) : (
          <ul className="grid gap-4">
            {recent.items.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/complaints/${item.id}`}
                  className="flex flex-col gap-4 rounded-[20px] border border-[var(--border-strong)] bg-white p-4 transition-colors hover:border-[var(--slate)] sm:flex-row sm:items-center"
                >
                  {item.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.image_url}
                      alt={`Photo of ${item.title}`}
                      className="h-36 w-full rounded-2xl object-cover sm:h-20 sm:w-28"
                      loading="lazy"
                    />
                  ) : (
                    <div className="hidden h-20 w-28 place-items-center rounded-2xl bg-[var(--soft-fill)] text-xs text-[var(--muted-text)] sm:grid">
                      No photo
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-heading text-base font-bold text-[var(--navy)]">
                      {item.title}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[var(--muted-text)]">
                      <CategoryTag category={item.category} />
                      <span>{formatRelative(item.created_at)}</span>
                    </p>
                    <div className="mt-3 max-w-sm">
                      <ProgressTracker status={item.status} createdAt={item.created_at} compact />
                    </div>
                  </div>
                  <StatusBadge status={item.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <DashboardContent />
    </Suspense>
  );
}
