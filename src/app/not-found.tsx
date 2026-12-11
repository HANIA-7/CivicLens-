import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 px-5 text-center">
      <p className="font-heading text-5xl font-bold text-[var(--slate-blue)]">404</p>
      <h1 className="font-heading text-2xl font-semibold">This page does not exist</h1>
      <p className="text-sm text-[var(--muted-text)]">
        The link may be old, or the report may have been removed.
      </p>
      <Button asChild>
        <Link href="/dashboard">Go to dashboard</Link>
      </Button>
    </main>
  );
}
