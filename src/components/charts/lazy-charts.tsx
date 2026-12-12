"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/badge";

const loading = () => <Skeleton className="h-[250px] w-full" />;

/** Charts are split out of the first load of the admin pages. */
export const CategoryChart = dynamic(
  () => import("./admin-charts").then((mod) => mod.CategoryChart),
  { ssr: false, loading },
);

export const StatusChart = dynamic(
  () => import("./admin-charts").then((mod) => mod.StatusChart),
  { ssr: false, loading },
);

export const TrendChart = dynamic(
  () => import("./admin-charts").then((mod) => mod.TrendChart),
  { ssr: false, loading },
);

/** The dashboard bar chart is split from the first load too. */
export const DashboardTrendChart = dynamic(
  () => import("./dashboard-trend").then((mod) => mod.DashboardTrendChart),
  { ssr: false, loading },
);
