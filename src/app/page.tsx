import Link from "next/link";
import { Camera, Eye, ListChecks, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import { getHomeFeed, type HomeFeed } from "@/server/services/home";
import {
  CATEGORY_LABELS,
  CATEGORY_TAG_CLASS,
  HIGH_PRIORITY_THRESHOLD,
  STATUS_LABELS,
  type Category,
} from "@/lib/constants";
import { daysSince } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { BiggerTextToggle } from "@/components/layout/bigger-text-toggle";
import { AnimatedCounter } from "@/components/common/animated-counter";
import { HomeMap } from "@/components/maps/home-map";

export const revalidate = 60;

const TAGS: Array<{ label: string; className: string }> = [
  { label: "Potholes", className: CATEGORY_TAG_CLASS.roads_potholes },
  { label: "Garbage", className: CATEGORY_TAG_CLASS.garbage_sanitation },
  { label: "Streetlights", className: CATEGORY_TAG_CLASS.streetlights },
  { label: "Water", className: CATEGORY_TAG_CLASS.waterlogging_drainage },
  { label: "Public infrastructure", className: CATEGORY_TAG_CLASS.public_infrastructure },
];

const EXAMPLE = {
  category: "roads_potholes" as Category,
  status: "under_review" as const,
  reasons: ["High severity +40", "3 open reports nearby +15", "Recent +8"],
};

export default async function HomePage() {
  let feed: HomeFeed | null = null;
  try {
    feed = await getHomeFeed();
  } catch {
    feed = null;
  }

  const counters = feed?.counters ?? { total: 0, resolved: 0, inProgress: 0, thisWeek: 0, open: 0 };
  const top = feed?.topReport ?? null;
  const urgent = top
    ? top.priority_score >= HIGH_PRIORITY_THRESHOLD ||
      top.severity === "high" ||
      top.severity === "critical"
    : false;
  const daysOpen = top ? daysSince(top.created_at) : 0;

  return (
    <div className="min-h-screen bg-[var(--page)]">
      <header className="border-b border-[var(--border-strong)] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-heading text-xl font-bold text-[var(--navy)]">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--navy)] text-white">
              <Eye className="h-5 w-5" aria-hidden />
            </span>
            CivicLens
          </Link>
          <nav className="flex items-center gap-2" aria-label="Main">
            <BiggerTextToggle />
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link href="/register">Create account</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main>
        <section className="hero-gradient">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-12 pt-10 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:pb-16 lg:pt-14">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-[var(--navy)]">
                <MapPin className="h-3.5 w-3.5" aria-hidden />
                Civic issue reporting · India
              </p>
              <h1 className="mt-4 font-heading text-4xl font-bold leading-[1.05] text-[var(--navy)] sm:text-5xl lg:text-6xl">
                See it. Snap it.
                <br />
                Get it fixed.
              </h1>
              <p className="mt-4 max-w-xl text-lg leading-relaxed text-[var(--body-text)]">
                A pothole, an overflowing bin, a dark street. Send a photo and a pin. Follow the
                report until it is fixed.
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Button asChild variant="action" size="lg" className="w-full sm:w-auto">
                  <Link href="/report">
                    <Camera aria-hidden />
                    Report a problem
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
                  <Link href="/login">I already have an account</Link>
                </Button>
              </div>

              <ul className="mt-6 flex flex-wrap gap-2" aria-label="Issue categories">
                {TAGS.map((tag) => (
                  <li
                    key={tag.label}
                    className={`rounded-full px-3 py-1.5 text-sm font-semibold ${tag.className}`}
                  >
                    {tag.label}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col gap-3">
              <HomeMap pins={feed?.pins ?? []} />
              {top ? (
                <div className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${CATEGORY_TAG_CLASS[top.category]}`}
                    >
                      {CATEGORY_LABELS[top.category]}
                    </span>
                    {urgent ? (
                      <span className="rounded-full bg-[var(--status-urgent)] px-3 py-1 text-xs font-bold text-white">
                        Urgent
                      </span>
                    ) : (
                      <span className="rounded-full bg-[var(--soft-fill)] px-3 py-1 text-xs font-semibold text-[var(--slate)]">
                        Standard
                      </span>
                    )}
                    <span className="text-xs font-semibold text-[var(--muted-text)]">
                      {STATUS_LABELS[top.status]}
                    </span>
                  </div>
                  <p className="mt-2 font-heading text-base font-bold text-[var(--navy)]">
                    Highest priority open report
                  </p>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {top.reasons.length > 0 ? (
                      top.reasons.map((reason) => (
                        <li
                          key={reason.label}
                          className="rounded-full bg-[var(--page)] px-2.5 py-1 text-xs font-medium text-[var(--body-text)]"
                        >
                          {reason.label}
                        </li>
                      ))
                    ) : (
                      <li className="text-xs text-[var(--muted-text)]">Being checked by an admin</li>
                    )}
                  </ul>
                  <p className="mt-2 text-sm text-[var(--muted-text)]">
                    Open for {daysOpen <= 0 ? "less than a day" : `${daysOpen} day${daysOpen === 1 ? "" : "s"}`}
                    {top.supporters_count > 0
                      ? ` · ${top.supporters_count} ${top.supporters_count === 1 ? "person says" : "people say"} me too`
                      : ""}
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted-text)]">
                    Public summary only. No name, title, photo or exact address is shown.
                  </p>
                </div>
              ) : (
                <div className="rounded-[20px] border-2 border-dashed border-[var(--border-strong)] bg-white p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${CATEGORY_TAG_CLASS[EXAMPLE.category]}`}>
                      {CATEGORY_LABELS[EXAMPLE.category]}
                    </span>
                    <span className="rounded-full bg-[var(--status-urgent)] px-3 py-1 text-xs font-bold text-white">
                      Urgent
                    </span>
                    <span className="text-xs font-semibold text-[var(--muted-text)]">
                      {STATUS_LABELS[EXAMPLE.status]}
                    </span>
                  </div>
                  <p className="mt-2 font-heading text-base font-bold text-[var(--navy)]">
                    Example (not a real report)
                  </p>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {EXAMPLE.reasons.map((reason) => (
                      <li
                        key={reason}
                        className="rounded-full bg-[var(--page)] px-2.5 py-1 text-xs font-medium text-[var(--body-text)]"
                      >
                        {reason}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-sm text-[var(--muted-text)]">
                    This card shows the layout. Real cards appear when open reports exist.
                  </p>
                </div>
              )}
              {!feed ? (
                <p className="rounded-2xl border border-[#E9C98B] bg-[#FDF0D5] px-4 py-2 text-sm font-medium text-[var(--status-fixing)]">
                  Live numbers are not available right now. Please try again in a minute.
                </p>
              ) : null}
            </div>
          </div>
        </section>

        <section className="border-y border-[var(--border-strong)] bg-white" aria-label="Live numbers">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-8 sm:px-6 lg:grid-cols-4">
            {[
              { label: "Reports", value: counters.total },
              { label: "Fixed", value: counters.resolved },
              { label: "In progress", value: counters.inProgress },
              { label: "This week", value: counters.thisWeek },
            ].map((stat) => (
              <div key={stat.label} className="rounded-[20px] bg-[var(--page)] px-4 py-5 text-center">
                <p className="font-heading text-4xl font-bold text-[var(--navy)]">
                  <AnimatedCounter value={stat.value} />
                </p>
                <p className="mt-1 text-sm font-semibold text-[var(--muted-text)]">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h2 className="font-heading text-2xl font-bold sm:text-3xl">Three steps</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: Camera,
                title: "Take a photo",
                body: "One clear photo in daylight. The AI suggests a title, a description and a category. You check it.",
              },
              {
                icon: MapPin,
                title: "Show the place",
                body: "Use your location or tap the map. Drag the pin to the exact spot and add a landmark.",
              },
              {
                icon: ListChecks,
                title: "Watch it get fixed",
                body: "Follow Reported, Under review, Being fixed and Fixed. Add Me too if you see the same problem.",
              },
            ].map((step, index) => (
              <li key={step.title} className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--soft-fill)] text-[var(--navy)]">
                  <step.icon className="h-5 w-5" aria-hidden />
                </span>
                <p className="mt-3 text-xs font-bold uppercase tracking-wide text-[var(--muted-text)]">
                  Step {index + 1}
                </p>
                <h3 className="mt-1 font-heading text-lg font-bold">{step.title}</h3>
                <p className="mt-1 text-base text-[var(--muted-text)]">{step.body}</p>
              </li>
            ))}
          </ul>

          <div className="mt-10 flex flex-col items-start gap-4 rounded-[20px] bg-[var(--navy)] p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <h2 className="font-heading text-2xl font-bold text-white">Start outside your door</h2>
              <p className="mt-1 max-w-xl text-base text-white/85">
                CivicLens is independent. Reports stay here and are checked by its own admins.
              </p>
            </div>
            <Button asChild variant="onDark" size="lg">
              <Link href="/register">
                <Sparkles aria-hidden />
                Create an account
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-strong)] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-[var(--muted-text)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" aria-hidden />© {new Date().getFullYear()} CivicLens.
            An independent civic reporting project.
          </p>
          <p>Not affiliated with any municipal or government body.</p>
        </div>
      </footer>
    </div>
  );
}
