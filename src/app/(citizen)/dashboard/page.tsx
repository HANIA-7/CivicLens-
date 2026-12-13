import Link from "next/link";
import Image from "next/image";
import { CircleCheck, Clock, FileText, ImageOff, MapPin, Megaphone } from "lucide-react";
import { requireUser } from "@/server/guards";
import { getDashboardStats } from "@/server/services/dashboard";
import { listComplaints, listPublicComplaints } from "@/server/services/complaint";
import { parsePeriodDays } from "@/lib/dashboard";
import { WelcomeBanner } from "@/components/dashboard/welcome-banner";
import { DashboardStatCard } from "@/components/dashboard/stat-card";
import { PeriodSelect } from "@/components/dashboard/period-select";
import { MapView } from "@/components/maps/map-view";
import { StatusBadge, CategoryTag } from "@/components/common/status-badge";
import { DashboardTrendChart } from "@/components/charts/lazy-charts";
import { Notice } from "@/components/layout/page-parts";
import { MegaphoneIllustration } from "@/components/illustrations/skyline";
import { daysSince, formatRelative } from "@/lib/utils";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const days = parsePeriodDays(params.days);

  const [stats, recent, allPins] = await Promise.all([
    getDashboardStats({ userId: user.id, days }).catch(() => null),
    listComplaints({
      filters: { sort: "newest" },
      pagination: { page: 1, pageSize: 5 },
      userId: user.id,
    }).catch(() => null),
    listPublicComplaints().catch(() => []),
  ]);

  const pins = allPins.filter((pin) => daysSince(pin.created_at) <= days).slice(0, 400);
  const firstName = user.fullName.split(" ")[0] || "there";

  return (
    <div className="flex flex-col gap-5">
      <WelcomeBanner firstName={firstName} />

      {!stats ? (
        <Notice tone="warning">
          Some dashboard numbers could not load. Refresh the page or try again in a moment.
        </Notice>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardStatCard
          label="Total Reports"
          value={stats?.total.value ?? 0}
          previous={stats?.total.previous ?? 0}
          daily={stats?.total.daily ?? []}
          tone="blue"
          icon={<FileText className="h-5 w-5" aria-hidden />}
        />
        <DashboardStatCard
          label="Resolved"
          value={stats?.resolved.value ?? 0}
          previous={stats?.resolved.previous ?? 0}
          daily={stats?.resolved.daily ?? []}
          tone="green"
          icon={<CircleCheck className="h-5 w-5" aria-hidden />}
        />
        <DashboardStatCard
          label="In Progress"
          value={stats?.inProgress.value ?? 0}
          previous={stats?.inProgress.previous ?? 0}
          daily={stats?.inProgress.daily ?? []}
          tone="orange"
          icon={<Clock className="h-5 w-5" aria-hidden />}
        />
        <DashboardStatCard
          label="This Week"
          value={stats?.thisWeek.value ?? 0}
          previous={stats?.thisWeek.previous ?? 0}
          daily={stats?.thisWeek.daily ?? []}
          tone="indigo"
          icon={<MapPin className="h-5 w-5" aria-hidden />}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <section className="card-surface flex flex-col gap-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-lg font-bold">City Overview</h2>
              <p className="text-sm text-[var(--muted-on-white)]">
                Real reports in the selected period.
              </p>
            </div>
            <PeriodSelect days={days} basePath="/dashboard" label="City overview period" />
          </div>

          <MapView
            items={pins}
            className="h-72 w-full"
            showStyleSwitch={false}
            isAdmin={user.role === "admin"}
          />

          <div className="flex flex-wrap items-center gap-4 text-sm text-[var(--muted-on-white)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[var(--pin-urgent)]" aria-hidden /> Open
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[var(--pin-open)]" aria-hidden /> In Progress
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[var(--pin-fixed)]" aria-hidden /> Resolved
            </span>
            <Link
              href="/map"
              className="ml-auto font-semibold text-[var(--primary)] underline underline-offset-4"
            >
              Open the full map
            </Link>
          </div>
        </section>

        <section className="card-surface flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-lg font-bold">Recent Reports</h2>
            <Link
              href="/complaints"
              className="text-sm font-semibold text-[var(--primary)] underline underline-offset-4"
            >
              View All
            </Link>
          </div>

          {!recent || recent.items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <p className="font-heading text-base font-bold">No reports yet</p>
              <p className="max-w-xs text-sm text-[var(--muted-on-white)]">
                Start with a photo of something that needs attention near you.
              </p>
              <Link
                href="/report"
                className="mt-1 inline-flex min-h-11 items-center rounded-full bg-[var(--sidebar)] px-5 text-sm font-semibold text-white"
              >
                Report your first problem
              </Link>
            </div>
          ) : (
            <ul className="flex flex-col divide-y divide-[var(--border-soft)]">
              {recent.items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/complaints/${item.id}`}
                    className="flex items-center gap-3 py-3 transition-colors hover:bg-[var(--soft-fill)]"
                  >
                    {item.image_url ? (
                      <Image
                        src={item.image_url}
                        alt=""
                        width={48}
                        height={48}
                        sizes="48px"
                        className="h-12 w-12 shrink-0 rounded-xl object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[var(--soft-fill)] text-[var(--muted-on-tint)]">
                        <ImageOff className="h-5 w-5" aria-hidden />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-heading text-base font-bold text-[var(--sidebar)]">
                        {item.title}
                      </span>
                      <span className="block truncate text-sm text-[var(--muted-on-white)]">
                        {item.address_text || "Place not named"} · {formatRelative(item.created_at)}
                      </span>
                      <span className="mt-1 block">
                        <CategoryTag category={item.category} />
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <StatusBadge status={item.status} />
                      <span aria-hidden className="text-[var(--muted-on-white)]">
                        ›
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <section className="card-surface flex flex-col gap-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-lg font-bold">Report Trends</h2>
              <p className="text-sm text-[var(--muted-on-white)]">Reports you sent in this period.</p>
            </div>
            <PeriodSelect days={days} basePath="/dashboard" label="Report trends period" />
          </div>
          <DashboardTrendChart data={stats?.trend ?? []} />
        </section>

        <section className="relative overflow-hidden rounded-[20px] border border-[var(--border-strong)] bg-gradient-to-b from-[var(--page-2)] to-white p-5">
          <div className="flex items-start gap-3">
            <MegaphoneIllustration className="h-20 w-20 shrink-0" />
            <div>
              <h2 className="font-heading text-lg font-bold">Be the change!</h2>
              <p className="mt-1 text-sm text-[var(--muted-on-white)]">
                Report issues and help make our city better.
              </p>
            </div>
          </div>
          <Link
            href="/report"
            className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--sidebar)] px-5 font-semibold text-white hover:bg-[var(--sidebar-hover)]"
          >
            <Megaphone className="h-5 w-5" aria-hidden />
            Report a Problem
          </Link>
          <svg viewBox="0 0 300 40" aria-hidden className="mt-4 h-8 w-full text-[var(--ill-2)]">
            <path
              d="M0 34h18V18h14V34h12V26h20v8h14V14h16v20h12v-8h18v8h16V10h14v24h18v-6h20v6h14V22h16v12h18v-4h22v12H0z"
              fill="currentColor"
              opacity="0.7"
            />
          </svg>
        </section>
      </div>
    </div>
  );
}
