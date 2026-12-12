"use client";

import { useEffect, useState } from "react";
import { CaseUpper } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "civiclens-bigger-text";

export function BiggerTextToggle({ className }: { className?: string }) {
  const [bigger, setBigger] = useState(false);

  useEffect(() => {
    const read = () => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY) === "true";
        setBigger(saved);
        document.documentElement.dataset.biggerText = saved ? "true" : "false";
      } catch {
        // Storage can be blocked; keep the default size.
      }
    };
    const timer = window.setTimeout(read, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function toggle() {
    const next = !bigger;
    setBigger(next);
    document.documentElement.dataset.biggerText = next ? "true" : "false";
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Ignore a blocked storage.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={bigger}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 border-[var(--border-strong)] bg-white px-3 text-sm font-semibold text-[var(--navy)] transition-colors hover:border-[var(--slate)]",
        bigger && "border-[var(--navy)] bg-[var(--soft-fill)]",
        className,
      )}
    >
      <CaseUpper className="h-4 w-4" aria-hidden />
      <span className="hidden sm:inline">Bigger text</span>
      <span className="sm:hidden">A+</span>
    </button>
  );
}
