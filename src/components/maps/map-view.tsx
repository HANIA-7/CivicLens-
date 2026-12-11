"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/badge";
import type { ComplaintMapProps } from "./complaint-map";

const ComplaintMap = dynamic(() => import("./complaint-map").then((mod) => mod.ComplaintMap), {
  ssr: false,
  loading: () => <Skeleton className="h-[420px] w-full" />,
});

export function MapView(props: ComplaintMapProps) {
  return <ComplaintMap {...props} />;
}
