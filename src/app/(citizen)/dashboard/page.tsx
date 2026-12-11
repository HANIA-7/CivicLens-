import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, MapPinned, PlusCircle } from "lucide-react";
import { requireUser } from "@/server/guards";
import { listComplaints } from "@/server/services/complaint";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/badge";
import { StatusBadge } from "@/components/common/status-badge";
import { formatRelative } from "@/lib/utils";
import { CATEGORY_LABELS, HIGH_PRIORITY_THRESHOLD } from "@/lib/constants";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

async function DashboardContent() {
  const user = await requireUser();
  const result = await listComplaints({
    filters: { sort: "newest" },
    pagination: { page: 1, pageSize: 5 },
    userId: user.id,
  });

  const counts = await listComplaints({
    filters: { sort: "newest" },
    pagination: { page: 1, pageSize: 50 },
    userId: user.id,
  });

  const open = counts.items.filter((item) => !["resolved", "rejected"].includes(item.status)).length;
  const resolved = counts.items.filter((item) => item.status === "resolved").length;
  const highPriority = counts.items.filter(
    (item) => item.priority_score >= HIGH_PRIORITY_THRESHOLD && item.status !== "rejected",
  ).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold sm:text-3xl">Hello, {user.fullName}</h1>
          <p className="mt-1 text-sm text-[var(--muted-text)]">
            Your reports and what is happening with them.
          </p>
        </div>
        <Button asChild>
          <Link href="/report">
            <PlusCircle className="h-4 w-4" aria-hidden />
            Report an issue
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total reports", value: result.total },
          { label: "Open", value: open },
          { label: "Resolved", value: resolved },
          { label: "High priority", value: highPriority },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
                {stat.label}
              </p>
              <p className="mt-2 font-heading text-3xl font-bold text-[var(--navy)]">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Recent reports</CardTitle>
          <Link href="/complaints" className="text-sm font-medium text-[var(--slate-blue)] hover:underline">
            See all
          </Link>
        </CardHeader>
        <CardContent>
          {result.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--pale-mist)] px-5 py-10 text-center">
              <p className="font-heading text-base font-semibold">No reports yet</p>
              <p className="mt-1 text-sm text-[var(--muted-text)]">
                Start with a photo of something that needs attention near you.
              </p>
              <Button asChild className="mt-4" size="sm">
                <Link href="/report">Report your first issue</Link>
              </Button>
            </div>
          ) : (
            <ul className="flex flex-col divide-y divide-[var(--pale-mist)]">
              {result.items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/complaints/${item.id}`}
                    className="flex items-center justify-between gap-3 py-3 hover:bg-[var(--pale-mist)]/20"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--navy)]">{item.title}</p>
                      <p className="text-xs text-[var(--muted-text)]">
                        {CATEGORY_LABELS[item.category]} · {formatRelative(item.created_at)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <StatusBadge status={item.status} />
                      <ArrowRight className="h-4 w-4 text-[var(--slate-blue)]" aria-hidden />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <Link href="/map">
            <MapPinned className="h-4 w-4" aria-hidden />
            Open the city map
          </Link>
        </Button>
      </div>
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
