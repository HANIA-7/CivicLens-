import Link from "next/link";
import { ArrowRight, Camera } from "lucide-react";
import { SkylineBanner } from "@/components/illustrations/skyline";

export function WelcomeBanner({ firstName }: { firstName: string }) {
  return (
    <section className="relative overflow-hidden rounded-[24px] border border-[var(--border-strong)] bg-gradient-to-br from-[var(--page-2)] via-[var(--page)] to-white p-5 shadow-[0_8px_24px_rgba(23,38,75,0.06)] sm:p-7">
      <div className="grid items-center gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col gap-3">
          <h1 className="font-heading text-2xl font-bold leading-tight sm:text-3xl">
            Welcome back, <span className="text-[var(--primary)]">{firstName}</span>!{" "}
            <span aria-hidden>👋</span>
          </h1>
          <p className="max-w-md text-base text-[var(--muted-on-white)]">
            Together, let&apos;s build a cleaner and safer city.
          </p>
          <Link
            href="/report"
            className="inline-flex min-h-12 w-fit items-center gap-2 rounded-full bg-[var(--sidebar)] px-6 font-semibold text-white shadow-[0_10px_20px_rgba(23,43,85,0.22)] transition-colors hover:bg-[var(--sidebar-hover)]"
          >
            <Camera className="h-5 w-5" aria-hidden />
            Report a Problem
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <SkylineBanner className="h-36 w-full sm:h-44 lg:h-48" />
      </div>
    </section>
  );
}
