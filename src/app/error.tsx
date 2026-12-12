"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Page error", error.message);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 px-5 text-center">
      <p className="font-heading text-5xl font-bold text-[var(--navy)]">Oops</p>
      <h1 className="font-heading text-2xl font-bold">Something went wrong</h1>
      <p className="text-base text-[var(--muted-text)]">
        The page could not load. Try again, or go back to the dashboard.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button variant="action" onClick={reset}>
          Try again
        </Button>
        <Button asChild variant="outline">
          <a href="/dashboard">Go to dashboard</a>
        </Button>
      </div>
    </main>
  );
}
