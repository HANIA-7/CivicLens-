"use client";

import { useEffect, useRef, useState } from "react";

/** Counts up once. Reduced motion shows the final number at once. */
export function AnimatedCounter({
  value,
  durationMs = 700,
}: {
  value: number;
  durationMs?: number;
}) {
  const [shown, setShown] = useState(value);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    const reduce =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || value <= 0) {
      const timer = window.setTimeout(() => setShown(value), 0);
      return () => window.clearTimeout(timer);
    }

    const started = performance.now();
    const from = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / durationMs);
      setShown(Math.round(from + (value - from) * progress));
      if (progress < 1) frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);

    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, [value, durationMs]);

  return (
    <span aria-label={String(value)} className="tabular-nums">
      {shown}
    </span>
  );
}
