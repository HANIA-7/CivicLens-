import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 px-5 text-center">
      <p className="font-heading text-6xl font-bold text-[var(--navy)]">404</p>
      <h1 className="font-heading text-2xl font-bold">This page does not exist</h1>
      <p className="text-base text-[var(--muted-text)]">
        The link may be old, or the report may have been removed.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild variant="action">
          <Link href="/dashboard">Go to dashboard</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Go to the home page</Link>
        </Button>
      </div>
    </main>
  );
}
