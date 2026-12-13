import Link from "next/link";
import { ArrowRight, Camera } from "lucide-react";

/**
 * Dashboard welcome section. The light city picture is the background;
 * the words sit on its faded left side. On phones a light overlay keeps the
 * navy text readable and the content stacks above the picture.
 */
export function WelcomeBanner({ firstName }: { firstName: string }) {
  return (
    <section className="relative isolate min-h-[260px] overflow-hidden rounded-[20px] border border-[var(--border-strong)] shadow-[0_8px_24px_rgba(23,38,75,0.06)]">
      <picture>
        <source srcSet="/civiclens-city-background.webp" type="image/webp" />
        <img
          src="/civiclens-city-background.png"
          alt=""
          aria-hidden
          className="absolute inset-0 -z-20 h-full w-full object-cover object-right-bottom"
          fetchPriority="high"
          decoding="async"
        />
      </picture>
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-b from-[rgba(244,247,255,0.92)] via-[rgba(244,247,255,0.7)] to-[rgba(244,247,255,0.15)] md:bg-gradient-to-r md:from-[rgba(244,247,255,0.94)] md:via-[rgba(244,247,255,0.6)] md:to-transparent"
      />

      <div className="relative flex min-h-[260px] flex-col justify-center gap-3 p-5 sm:p-7 lg:max-w-[58%] lg:p-8">
        <h1 className="font-heading text-2xl font-bold leading-tight text-[var(--sidebar)] sm:text-3xl">
          Welcome back, <span className="text-[var(--primary)]">{firstName}</span>!{" "}
          <span aria-hidden>👋</span>
        </h1>
        <p className="max-w-md text-base text-[var(--ink)]">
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
    </section>
  );
}
