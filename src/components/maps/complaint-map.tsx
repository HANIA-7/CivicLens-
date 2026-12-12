"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Map as MapLibreMap,
  NavigationControl,
  AttributionControl,
  setWorkerUrl,
  type GeoJSONSource,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { CATEGORY_COLOR, DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM } from "@/lib/constants";
import { STATUS_LABELS } from "@/lib/constants";
import type { Hotspot, PublicComplaint } from "@/types";
import { cn } from "@/lib/utils";
setWorkerUrl(
  new URL(
    "maplibre-gl/dist/maplibre-gl-worker.mjs",
    import.meta.url,
  ).toString(),
);
const SOURCE_ID = "civiclens-complaints";

export interface ComplaintMapProps {
  items: PublicComplaint[];
  hotspots?: Hotspot[];
  showHotspots?: boolean;
  onSelect?: (complaint: PublicComplaint) => void;
  focus?: [number, number] | null;
  className?: string;
  pickMode?: boolean;
  onPick?: (lngLat: { lng: number; lat: number }) => void;
  markerPosition?: { lng: number; lat: number } | null;
}

function styleUrl() {
  const key = process.env.NEXT_PUBLIC_MAPTILER_API_KEY?.trim();
  return key
    ? `https://api.maptiler.com/maps/streets-v2/style.json?key=${key}`
    : null;
}

export function ComplaintMap({
  items,
  hotspots = [],
  showHotspots = false,
  onSelect,
  focus,
  className,
  pickMode = false,
  onPick,
  markerPosition,
}: ComplaintMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [tilesFailed, setTilesFailed] = useState(!styleUrl());
  const [ready, setReady] = useState(false);

  const geojson = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: items.map((item) => ({
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: [item.longitude, item.latitude] },
        properties: {
          id: item.id,
          title: item.title,
          category: item.category,
          status: item.status,
          color: CATEGORY_COLOR[item.category] ?? "#55657B",
        },
      })),
    }),
    [items],
  );

  useEffect(() => {
    const url = styleUrl();
    if (!url || !containerRef.current || mapRef.current) return;

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: containerRef.current,
        style: url,
        center: DEFAULT_MAP_CENTER,
        zoom: DEFAULT_MAP_ZOOM,
        attributionControl: { compact: true },
      });
    } catch {
      // Deferred: state updates inside an effect body are not allowed.
      window.setTimeout(() => setTilesFailed(true), 0);
      return;
    }
    mapRef.current = map;

    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new AttributionControl({ compact: true }), "bottom-right");

    map.on("error", () => setTilesFailed(true));
    map.on("load", () => setReady(true));

    if (pickMode) {
      map.on("click", (event) => {
        onPick?.({ lng: event.lngLat.lng, lat: event.lngLat.lat });
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickMode]);

  // Complaints source and cluster layers.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    const data = geojson as unknown as Parameters<GeoJSONSource["setData"]>[0];
    const existing = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;

    if (existing) {
      existing.setData(data);
    } else {
      map.addSource(SOURCE_ID, { type: "geojson", data, cluster: true, clusterRadius: 45 });

      map.addLayer({
        id: "clusters",
        type: "circle",
        source: SOURCE_ID,
        filter: ["has", "point_count"],
        paint: {
          "circle-color": "#3F5169",
          "circle-opacity": 0.85,
          "circle-radius": ["step", ["get", "point_count"], 16, 10, 22, 40, 28],
        },
      });
      map.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: SOURCE_ID,
        filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 12 },
        paint: { "text-color": "#FFFFFF" },
      });
      map.addLayer({
        id: "points",
        type: "circle",
        source: SOURCE_ID,
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": 7,
          "circle-stroke-width": 2,
          "circle-stroke-color": "#F6F7F8",
        },
      });

      map.on("click", "points", (event) => {
        const feature = event.features?.[0];
        if (!feature) return;
        const properties = feature.properties as Record<string, string>;
        const item = items.find((entry) => entry.id === properties.id);
        if (item && onSelect) onSelect(item);
      });
      map.on("mouseenter", "points", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "points", () => {
        map.getCanvas().style.cursor = pickMode ? "crosshair" : "";
      });
    }
  }, [geojson, ready, items, onSelect, pickMode]);

  // Hotspot layer.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const HOTSPOT_SOURCE = "civiclens-hotspots";

    if (map.getSource(HOTSPOT_SOURCE)) {
      (map.getSource(HOTSPOT_SOURCE) as GeoJSONSource).setData({
        type: "FeatureCollection",
        features: showHotspots
          ? hotspots.map((hotspot) => ({
              type: "Feature" as const,
              geometry: { type: "Point" as const, coordinates: [hotspot.longitude, hotspot.latitude] },
              properties: { count: hotspot.report_count },
            }))
          : [],
      });
      return;
    }

    map.addSource(HOTSPOT_SOURCE, {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: hotspots.map((hotspot) => ({
          type: "Feature" as const,
          geometry: { type: "Point" as const, coordinates: [hotspot.longitude, hotspot.latitude] },
          properties: { count: hotspot.report_count },
        })),
      },
    });
    map.addLayer({
      id: "hotspot-circles",
      type: "circle",
      source: HOTSPOT_SOURCE,
      paint: {
        "circle-color": "#A64B3C",
        "circle-opacity": 0.16,
        "circle-radius": ["step", ["get", "count"], 30, 5, 44, 10, 60],
        "circle-stroke-color": "#A64B3C",
        "circle-stroke-opacity": 0.4,
        "circle-stroke-width": 1,
      },
    });
  }, [hotspots, ready, showHotspots]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !focus) return;
    map.flyTo({ center: focus, zoom: Math.max(map.getZoom(), 14), duration: 800 });
  }, [focus, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !markerPosition) return;
    map.flyTo({ center: [markerPosition.lng, markerPosition.lat], zoom: 15, duration: 600 });
  }, [markerPosition, ready]);

  return (
    <div className={cn("relative min-h-[320px] overflow-hidden rounded-[1.25rem] border border-[var(--pale-mist)]", className)}>
      <div ref={containerRef} className="h-full min-h-[320px] w-full" aria-label="Map of civic reports" />
      {tilesFailed ? (
        <div className="pointer-events-none absolute inset-x-3 top-3 rounded-xl border border-[var(--severity-medium)]/40 bg-[var(--cloud)]/95 px-3 py-2 text-xs font-medium text-[var(--severity-medium)]">
          Map tiles could not load. The list below shows the same reports.
        </div>
      ) : null}
      {pickMode ? (
        <p className="pointer-events-none absolute inset-x-3 bottom-3 rounded-xl bg-[var(--navy)]/85 px-3 py-2 text-center text-xs text-white">
          Tap the map to place the pin.
        </p>
      ) : null}
      <div className="absolute bottom-3 left-3 rounded-lg bg-[var(--cloud)]/95 px-2 py-1 text-[10px] font-medium text-[var(--muted-text)]">
        {items.length} report{items.length === 1 ? "" : "s"} · {STATUS_LABELS.submitted} and later
      </div>
    </div>
  );
}

export default ComplaintMap;
