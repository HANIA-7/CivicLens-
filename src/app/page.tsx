import Link from "next/link";
import {
  Camera,
  ChartNoAxesColumn,
  Eye,
  MapPinned,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const FEATURES = [
  {
    icon: Camera,
    title: "Photo-first reporting",
    body: "Take a picture, add a short description and drop a pin. The form works on a phone in the street.",
  },
  {
    icon: Sparkles,
    title: "AI suggestion, clearly labelled",
    body: "A vision model describes what is visible in the photo and suggests a category and severity. You and admins always see it as a suggestion, not a fact.",
  },
  {
    icon: MapPinned,
    title: "One live map",
    body: "Every report appears on an interactive map, clustered by area, with filters for category and status.",
  },
  {
    icon: ChartNoAxesColumn,
    title: "Real statistics",
    body: "Admins see counts, trends and civic hotspots built only from reports that really exist.",
  },
  {
    icon: Eye,
    title: "Duplicate aware",
    body: "Similar nearby reports are flagged so effort is not wasted. Nothing is ever merged automatically.",
  },
  {
    icon: ShieldCheck,
    title: "Private by design",
    body: "The public map shows issue details only. Your name and contact details are never exposed.",
  },
];

const STEPS = [
  { title: "Report", body: "Add a photo, a description and the exact spot." },
  { title: "Review", body: "The AI suggests what it sees. Admins confirm the details." },
  { title: "Track", body: "Follow the status from submitted to resolved." },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Link href="/" className="flex items-center gap-2 font-heading text-lg font-bold text-[var(--navy)]">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--slate-ink)] text-white">
              <Eye className="h-4 w-4" aria-hidden />
            </span>
            CivicLens
          </Link>
          <nav className="flex items-center gap-2" aria-label="Main">
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/register">Create account</Link>
            </Button>
          </nav>
        </div>
      </header>

      <section className="hero-gradient relative overflow-hidden">
        <div className="relative z-10 mx-auto flex min-h-[92vh] max-w-6xl flex-col justify-center px-5 pb-24 pt-32">
          <div className="max-w-2xl">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[var(--navy)]">
              Civic issue reporting · India
            </p>
            <h1 className="font-heading text-4xl font-bold leading-tight text-[var(--navy)] sm:text-5xl lg:text-6xl">
              See your city clearly.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--body-text)] sm:text-lg">
              Photograph a pothole, a broken streetlight or a blocked drain. CivicLens records it,
              lets an AI assistant describe what it sees, and gives admins a clear picture of what
              needs attention first.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href="/register">Report an issue</Link>
              </Button>
              <Button asChild size="lg" variant="onDark">
                <Link href="/login">I already have an account</Link>
              </Button>
            </div>

            <div className="glass-panel mt-10 max-w-xl rounded-[1.5rem] p-5 sm:p-6">
              <h2 className="font-heading text-base font-semibold text-white">
                An independent civic tool
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/85">
                CivicLens is an independent platform. Reports stay inside CivicLens and are reviewed
                by its own admins. It is not connected to any municipal or government system.
              </p>
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0">
            <svg
              viewBox="0 0 1440 320"
              aria-hidden="true"
              className="h-[220px] w-full sm:h-[300px]"
              preserveAspectRatio="none"
            >
              <path
                d="M0 220 L170 120 L300 190 L430 90 L560 200 L700 140 L840 220 L980 150 L1120 210 L1260 130 L1440 200 L1440 320 L0 320 Z"
                fill="#1F3450"
                opacity="0.55"
              />
              <path
                d="M0 260 L140 190 L280 245 L420 175 L560 250 L700 200 L840 265 L980 205 L1120 260 L1260 195 L1440 250 L1440 320 L0 320 Z"
                fill="#1F3450"
                opacity="0.85"
              />
              <path
                d="M0 300 C240 260 480 290 720 275 C960 260 1200 295 1440 275 L1440 320 L0 320 Z"
                fill="#CBD6E2"
              />
            </svg>
          </div>
        </div>
      </section>

      <section className="bg-[var(--cloud)] px-5 py-16" id="problem">
        <div className="mx-auto max-w-5xl">
          <h2 className="font-heading text-2xl font-bold sm:text-3xl">The problem</h2>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-[var(--body-text)]">
            A broken footpath or an overflowing bin is easy to see and hard to track. Citizens do not
            know where to send a photo, and the same issue gets reported again by the next person.
            Without a record, nothing can be prioritised.
          </p>
        </div>
      </section>

      <section className="px-5 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="font-heading text-2xl font-bold sm:text-3xl">The solution</h2>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-[var(--body-text)]">
            CivicLens keeps one clean record per report: a photo, a place, a category, a status and a
            transparent priority score. An AI assistant suggests what it sees. An admin verifies it.
            Numbered facts stay separate from guesses.
          </p>
        </div>
      </section>

      <section className="bg-[var(--cloud)] px-5 py-16" id="features">
        <div className="mx-auto max-w-5xl">
          <h2 className="font-heading text-2xl font-bold sm:text-3xl">Features</h2>
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <li key={feature.title} className="rounded-[1.25rem] border border-[var(--pale-mist)] bg-white/70 p-5">
                <feature.icon className="h-5 w-5 text-[var(--slate-blue)]" aria-hidden />
                <h3 className="mt-3 font-heading text-base font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted-text)]">{feature.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-5 py-16" id="how-it-works">
        <div className="mx-auto max-w-5xl">
          <h2 className="font-heading text-2xl font-bold sm:text-3xl">How it works</h2>
          <ol className="mt-8 grid gap-5 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="rounded-[1.25rem] border border-[var(--pale-mist)] bg-[var(--cloud)] p-5">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--slate-ink)] font-heading text-sm font-bold text-white">
                  {index + 1}
                </span>
                <h3 className="mt-3 font-heading text-base font-semibold">{step.title}</h3>
                <p className="mt-1 text-sm text-[var(--muted-text)]">{step.body}</p>
              </li>
            ))}
          </ol>

          <div className="mt-12 rounded-[1.5rem] bg-[var(--navy)] px-6 py-10 text-center sm:px-10">
            <h2 className="font-heading text-2xl font-bold text-white sm:text-3xl">
              Start with the street outside your door
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-white/80">
              Create a free account, report one issue and follow it through to resolution.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" variant="onDark">
                <Link href="/register">Create an account</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-white/50 text-white hover:bg-white/10">
                <Link href="/login">Sign in</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--pale-mist)] bg-[var(--cloud)] px-5 py-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 text-sm text-[var(--muted-text)] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} CivicLens. An independent civic reporting project.</p>
          <p>Not affiliated with any municipal or government body.</p>
        </div>
      </footer>
    </div>
  );
}
