"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ComplaintMapProps } from "./complaint-map";

const ComplaintMap = dynamic(() => import("./complaint-map").then((mod) => mod.ComplaintMap), {
  ssr: false,
  loading: () => <Skeleton className="h-full min-h-[320px] w-full" />,
});

/**
 * The map library is about 300 KB of JavaScript. It is mounted only when the
 * map comes near the screen, so a page whose map is below the fold paints
 * without paying for it.
 */
export function MapView(props: ComplaintMapProps) {
  const holder = useRef<HTMLDivElement>(null);
  const [nearScreen, setNearScreen] = useState(false);

  useEffect(() => {
    const node = holder.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      const timer = window.setTimeout(() => setNearScreen(true), 0);
      return () => window.clearTimeout(timer);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNearScreen(true);
          observer.disconnect();
        }
      },
      { rootMargin: "300px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={holder} className={cn("relative", props.className ?? "h-72 w-full")}>
      {nearScreen ? (
        <ComplaintMap {...props} className="h-full w-full" />
      ) : (
        <Skeleton className="h-full min-h-[240px] w-full" />
      )}
    </div>
  );
}
