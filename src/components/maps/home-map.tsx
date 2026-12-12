"use client";

import { useMemo } from "react";
import type { HomePin } from "@/server/services/home";
import { MapView } from "./map-view";
import type { PublicComplaint } from "@/types";

/** The public home map: anonymous pins, navy style, no ids in the data. */
export function HomeMap({ pins }: { pins: HomePin[] }) {
  const items = useMemo<PublicComplaint[]>(
    () =>
      pins.map((pin, index) => ({
        id: `home-${index}`,
        title: "",
        category: pin.category,
        status: pin.status,
        severity: pin.urgent ? "high" : null,
        priority_score: pin.urgent ? 70 : 0,
        latitude: pin.latitude,
        longitude: pin.longitude,
        created_at: "",
        is_owner: false,
      })),
    [pins],
  );

  return (
    <MapView
      items={items}
      defaultStyle="night"
      anonymous
      showStyleSwitch
      className="h-[340px] sm:h-[420px]"
    />
  );
}
