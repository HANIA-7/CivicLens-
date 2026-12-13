"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  AttributionControl,
  Popup,
  setWorkerUrl,
  type GeoJSONSource,
  type MapLayerMouseEvent,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { LocateFixed, TriangleAlert } from "lucide-react";
import {
  CATEGORY_LABELS,
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  MAP_STYLES,
  NIGHT_MAP_STYLE,
  PIN_FIXED,
  PIN_OPEN,
  PIN_URGENT,
  SEVERITY_LABELS,
  STATUS_LABELS,
  type MapStyleId,
} from "@/lib/constants";
import type { Hotspot, PublicComplaint } from "@/types";
import { reportLink } from "@/lib/map-links";
import { formatDate, formatRelative } from "@/lib/utils";
import { cn } from "@/lib/utils";

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());

const SOURCE_ID = "civiclens-complaints";
const HOTSPOT_SOURCE = "civiclens-hotspots";
const LOCATION_SOURCE = "civiclens-my-location";
const STYLE_STORAGE_KEY = "civiclens-map-style";

export type MapStylePreset = "streets" | "night";

export interface ComplaintMapProps {
  items: PublicComplaint[];
  hotspots?: Hotspot[];
  showHotspots?: boolean;
  focus?: [number, number] | null;
  className?: string;
  pickMode?: boolean;
  onPick?: (lngLat: { lng: number; lat: number }) => void;
  markerPosition?: { lng: number; lat: number } | null;
  myLocation?: { lng: number; lat: number; accuracy?: number } | null;
  isAdmin?: boolean;
  onSelect?: (complaint: PublicComplaint) => void;
  onMeToo?: (complaint: PublicComplaint) => void;
  defaultStyle?: MapStylePreset;
  showStyleSwitch?: boolean;
  /** Home map: no titles, no ids, no links. */
  anonymous?: boolean;
}

function styleUrl(styleId: MapStyleId): string | null {
  const key = process.env.NEXT_PUBLIC_MAPTILER_API_KEY?.trim();
  if (!key) return null;
  const found = [...MAP_STYLES, NIGHT_MAP_STYLE].find((style) => style.id === styleId);
  if (!found) return null;
  return `https://api.maptiler.com/maps/${found.style}/style.json?key=${encodeURIComponent(key)}`;
}

function readSavedStyle(fallback: MapStyleId): MapStyleId {
  try {
    const saved = window.localStorage.getItem(STYLE_STORAGE_KEY);
    if (saved && [...MAP_STYLES, NIGHT_MAP_STYLE].some((style) => style.id === saved)) {
      return saved as MapStyleId;
    }
  } catch {
    // localStorage can be blocked; the default is fine.
  }
  return fallback;
}

function saveStyle(styleId: MapStyleId) {
  try {
    window.localStorage.setItem(STYLE_STORAGE_KEY, styleId);
  } catch {
    // Ignore a blocked storage.
  }
}

function circlePolygon(longitude: number, latitude: number, radiusMeters: number) {
  const points = 64;
  const distanceX = radiusMeters / (111_320 * Math.cos((latitude * Math.PI) / 180));
  const distanceY = radiusMeters / 110_540;
  const coordinates: Array<[number, number]> = [];
  for (let index = 0; index < points; index += 1) {
    const angle = (index / points) * 2 * Math.PI;
    coordinates.push([
      longitude + distanceX * Math.cos(angle),
      latitude + distanceY * Math.sin(angle),
    ]);
  }
  coordinates.push(coordinates[0]);
  return {
    type: "FeatureCollection" as const,
    features: [
      {
        type: "Feature" as const,
        geometry: { type: "Polygon" as const, coordinates: [coordinates] },
        properties: {},
      },
    ],
  };
}

function statusPinColor(item: PublicComplaint): string {
  if (item.status === "resolved") return PIN_FIXED;
  if (
    item.severity === "high" ||
    item.severity === "critical" ||
    (item.priority_score ?? 0) >= 60
  ) {
    return PIN_URGENT;
  }
  return PIN_OPEN;
}

function openStatus(status: string) {
  return status !== "resolved" && status !== "rejected";
}

interface HandlerRefs {
  items: PublicComplaint[];
  hotspots: Hotspot[];
  showHotspots: boolean;
  pickMode: boolean;
  isAdmin: boolean;
  anonymous: boolean;
  onPick?: (lngLat: { lng: number; lat: number }) => void;
  onSelect?: (complaint: PublicComplaint) => void;
  onMeToo?: (complaint: PublicComplaint) => void;
}

export function ComplaintMap({
  items,
  hotspots = [],
  showHotspots = false,
  focus,
  className,
  pickMode = false,
  onPick,
  markerPosition,
  myLocation,
  isAdmin = false,
  onSelect,
  onMeToo,
  defaultStyle = "streets",
  showStyleSwitch = true,
  anonymous = false,
}: ComplaintMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const pickMarkerRef = useRef<Marker | null>(null);
  const locationMarkerRef = useRef<Marker | null>(null);
  const styleIdRef = useRef<MapStyleId>(defaultStyle);
  const myLocationRef = useRef(myLocation);
  myLocationRef.current = myLocation;
  const handlersRef = useRef<HandlerRefs>({
    items,
    hotspots,
    showHotspots,
    pickMode,
    isAdmin,
    anonymous,
    onPick,
    onSelect,
    onMeToo,
  });

  const [styleId, setStyleId] = useState<MapStyleId>(defaultStyle);
  const [ready, setReady] = useState(false);
  const [tilesFailed, setTilesFailed] = useState(!styleUrl(defaultStyle));
  const [notice, setNotice] = useState<string | null>(null);

  handlersRef.current = {
    items,
    hotspots,
    showHotspots,
    pickMode,
    isAdmin,
    anonymous,
    onPick,
    onSelect,
    onMeToo,
  };
  styleIdRef.current = styleId;

  const geojson = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: items.map((item) => ({
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: [item.longitude, item.latitude] },
        properties: {
          id: item.id,
          color: statusPinColor(item),
        },
      })),
    }),
    [items],
  );

  const hotspotGeojson = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: showHotspots
        ? hotspots.map((hotspot) => ({
            type: "Feature" as const,
            geometry: {
              type: "Point" as const,
              coordinates: [hotspot.longitude, hotspot.latitude],
            },
            properties: {
              cluster_id: hotspot.cluster_id,
              count: hotspot.report_count,
            },
          }))
        : [],
    }),
    [hotspots, showHotspots],
  );

  function closePopup() {
    popupRef.current?.remove();
    popupRef.current = null;
  }

  function openComplaintPopup(map: MapLibreMap, id: string) {
    const item = handlersRef.current.items.find((entry) => entry.id === id);
    if (!item) return;
    closePopup();

    const content = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = handlersRef.current.anonymous
      ? CATEGORY_LABELS[item.category]
      : item.title;
    content.appendChild(title);

    const meta = document.createElement("p");
    meta.textContent = `${CATEGORY_LABELS[item.category]} · ${STATUS_LABELS[item.status]}`;
    content.appendChild(meta);

    if (!handlersRef.current.anonymous) {
      const detail = document.createElement("p");
      const severity = item.severity ? `${SEVERITY_LABELS[item.severity]} severity` : "Not rated";
      detail.textContent = `${severity} · ${formatRelative(item.created_at)}`;
      content.appendChild(detail);

      const link = reportLink({ id: item.id, isAdmin: handlersRef.current.isAdmin });
      const anchor = document.createElement("a");
      anchor.href = link;
      anchor.textContent = handlersRef.current.isAdmin ? "Open in admin view" : "Open details";
      const wrap = document.createElement("p");
      wrap.appendChild(anchor);
      content.appendChild(wrap);

      if (handlersRef.current.onMeToo && openStatus(item.status)) {
        const supporters = item.supporters_count ?? 0;
        const count = document.createElement("p");
        count.textContent = `${supporters} ${supporters === 1 ? "person says" : "people say"} me too`;
        content.appendChild(count);

        const button = document.createElement("button");
        button.type = "button";
        button.textContent = item.supported ? "You said me too" : "Me too";
        button.disabled = Boolean(item.supported);
        button.addEventListener("click", () => {
          button.disabled = true;
          button.textContent = "Saving…";
          handlersRef.current.onMeToo?.(item);
        });
        content.appendChild(button);
      }
    }

    handlersRef.current.onSelect?.(item);

    popupRef.current = new Popup({ closeButton: true, maxWidth: "280px", offset: 12 })
      .setLngLat([item.longitude, item.latitude])
      .setDOMContent(content)
      .addTo(map);
  }

  function openHotspotPopup(map: MapLibreMap, clusterId: number) {
    const hotspot = handlersRef.current.hotspots.find(
      (entry) => String(entry.cluster_id) === String(clusterId),
    );
    if (!hotspot) return;
    closePopup();

    const content = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = `Hotspot · ${hotspot.report_count} reports`;
    content.appendChild(title);

    const top = Object.entries(hotspot.category_counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    for (const [category, count] of top) {
      const line = document.createElement("p");
      line.textContent = `${CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS] ?? "Other"}: ${count}`;
      content.appendChild(line);
    }

    const latest = document.createElement("p");
    latest.textContent = `Latest report: ${formatDate(hotspot.latest_report)}`;
    content.appendChild(latest);

    const links = hotspot.complaint_ids.slice(0, 5).map((id) => {
      const item = handlersRef.current.items.find((entry) => entry.id === id);
      return {
        href: reportLink({ id, isAdmin: handlersRef.current.isAdmin }),
        label: item?.title ?? "Open report",
      };
    });

    for (const entry of links) {
      const anchor = document.createElement("a");
      anchor.href = entry.href;
      anchor.textContent = entry.label;
      anchor.style.display = "block";
      content.appendChild(anchor);
    }

    popupRef.current = new Popup({ closeButton: true, maxWidth: "300px", offset: 10 })
      .setLngLat([hotspot.longitude, hotspot.latitude])
      .setDOMContent(content)
      .addTo(map);
  }

  /** Adds the data sources and layers again after every style change. */
  function attachData(map: MapLibreMap) {
    const complaints = geojson as unknown as Parameters<GeoJSONSource["setData"]>[0];
    const existing = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
    if (existing) {
      existing.setData(complaints);
    } else {
      map.addSource(SOURCE_ID, {
        type: "geojson",
        data: complaints,
        cluster: true,
        clusterRadius: 45,
      });

      map.addLayer({
        id: "clusters",
        type: "circle",
        source: SOURCE_ID,
        filter: ["has", "point_count"],
        paint: {
          "circle-color": "#1F3450",
          "circle-opacity": 0.92,
          "circle-radius": ["step", ["get", "point_count"], 17, 10, 23, 40, 30],
          "circle-stroke-width": 3,
          "circle-stroke-color": "#FFFFFF",
        },
      });
      map.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: SOURCE_ID,
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-size": 13,
          "text-font": ["Open Sans Bold", "Arial Unicode MS Bold"],
        },
        paint: { "text-color": "#FFFFFF" },
      });
      map.addLayer({
        id: "points",
        type: "circle",
        source: SOURCE_ID,
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": 9,
          "circle-stroke-width": 3,
          "circle-stroke-color": "#FFFFFF",
          "circle-opacity": 1,
        },
      });
    }

    const hotspotData = hotspotGeojson as unknown as Parameters<GeoJSONSource["setData"]>[0];
    const hotspotSource = map.getSource(HOTSPOT_SOURCE) as GeoJSONSource | undefined;
    if (hotspotSource) {
      hotspotSource.setData(hotspotData);
      if (map.getLayer("hotspot-circles")) {
        map.setLayoutProperty(
          "hotspot-circles",
          "visibility",
          handlersRef.current.showHotspots ? "visible" : "none",
        );
      }
    } else {
      map.addSource(HOTSPOT_SOURCE, { type: "geojson", data: hotspotData });
      map.addLayer({
        id: "hotspot-circles",
        type: "circle",
        source: HOTSPOT_SOURCE,
        layout: { visibility: handlersRef.current.showHotspots ? "visible" : "none" },
        paint: {
          "circle-color": PIN_URGENT,
          "circle-opacity": 0.2,
          // 12 to 26 px, so the hotspot is a real click target even under the
          // report points that belong to it.
          "circle-radius": ["interpolate", ["linear"], ["get", "count"], 3, 12, 25, 18, 60, 26],
          "circle-stroke-color": PIN_URGENT,
          "circle-stroke-opacity": 0.7,
          "circle-stroke-width": 3,
        },
      });
    }

    attachAccuracy(map);
  }

  function attachAccuracy(map: MapLibreMap) {
    const location = myLocationRef.current;
    const data = location
      ? circlePolygon(location.lng, location.lat, Math.max(location.accuracy ?? 40, 20))
      : { type: "FeatureCollection" as const, features: [] };
    const source = map.getSource(LOCATION_SOURCE) as GeoJSONSource | undefined;
    const casted = data as unknown as Parameters<GeoJSONSource["setData"]>[0];

    if (source) {
      source.setData(casted);
      return;
    }
    map.addSource(LOCATION_SOURCE, { type: "geojson", data: casted });
    map.addLayer({
      id: "my-location-accuracy",
      type: "fill",
      source: LOCATION_SOURCE,
      paint: { "fill-color": "#2563EB", "fill-opacity": 0.12 },
    });
  }

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const startStyle = readSavedStyle(defaultStyle);
    setStyleId(startStyle);
    styleIdRef.current = startStyle;

    const url = styleUrl(startStyle);
    if (!url) {
      const timer = window.setTimeout(() => setTilesFailed(true), 0);
      return () => window.clearTimeout(timer);
    }

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container,
        style: url,
        center: focus ?? DEFAULT_MAP_CENTER,
        zoom: focus ? 14 : DEFAULT_MAP_ZOOM,
        attributionControl: { compact: true },
      });
    } catch {
      const timer = window.setTimeout(() => setTilesFailed(true), 0);
      return () => window.clearTimeout(timer);
    }

    mapRef.current = map;
    // Browser tests need the map to project a hotspot to a pixel. The hook is
    // only built when this flag is set, and production never sets it.
    if (process.env.NEXT_PUBLIC_E2E_TEST_HOOKS === "1") {
      (window as unknown as { __civicLensMap?: MapLibreMap }).__civicLensMap = map;
    }
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new AttributionControl({ compact: true }), "bottom-right");

    const handleStyleLoad = () => {
      attachData(map);
      setReady(true);
    };
    map.on("load", handleStyleLoad);
    map.on("style.load", handleStyleLoad);

    map.on("error", (event) => {
      const error = (event as unknown as { error?: { status?: number; message?: string } }).error;
      const message = error?.message ?? "";
      const forbidden = error?.status === 403 || error?.status === 401 || /40[13]/.test(message);
      if (forbidden) {
        if (styleIdRef.current !== "streets") {
          setNotice("That map style is not available here. Showing Streets instead.");
          changeStyle("streets");
        } else {
          setTilesFailed(true);
        }
        return;
      }
      if (/style|tiles|sprite|glyphs/i.test(message)) setTilesFailed(true);
    });

    map.on("click", (event: MapLayerMouseEvent) => {
      if (handlersRef.current.pickMode) {
        handlersRef.current.onPick?.({ lng: event.lngLat.lng, lat: event.lngLat.lat });
        return;
      }
      const layers = ["clusters", "hotspot-circles", "points"].filter((id) => map.getLayer(id));
      if (layers.length === 0) return;
      const features = map.queryRenderedFeatures(event.point, { layers });
      if (features.length === 0) return;
      // A hotspot sits under its own report points, so it wins when it is hit.
      const hotspot = features.find((feature) => feature.layer.id === "hotspot-circles");
      if (hotspot) {
        openHotspotPopup(map, Number(hotspot.properties?.cluster_id));
        return;
      }
      const top = features[0];
      if (top.layer.id === "clusters") {
        const clusterId = Number(top.properties?.cluster_id);
        const source = map.getSource(SOURCE_ID) as GeoJSONSource;
        source
          .getClusterExpansionZoom(clusterId)
          .then((zoom) => {
            map.easeTo({
              center: (top.geometry as { coordinates: [number, number] }).coordinates,
              zoom,
              duration: 500,
            });
          })
          .catch(() => undefined);
        return;
      }
      const id = String(top.properties?.id ?? "");
      if (id) openComplaintPopup(map, id);
    });

    map.on("mousemove", (event: MapLayerMouseEvent) => {
      if (handlersRef.current.pickMode) return;
      const layers = ["clusters", "hotspot-circles", "points"].filter((id) => map.getLayer(id));
      if (layers.length === 0) return;
      const features = map.queryRenderedFeatures(event.point, { layers });
      map.getCanvas().style.cursor = features.length > 0 ? "pointer" : "";
    });

    return () => {
      popupRef.current?.remove();
      pickMarkerRef.current?.remove();
      locationMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
      if (process.env.NEXT_PUBLIC_E2E_TEST_HOOKS === "1") {
        delete (window as unknown as { __civicLensMap?: MapLibreMap }).__civicLensMap;
      }
    };
    // The map is created once; data and callbacks flow through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeStyle(next: MapStyleId) {
    const map = mapRef.current;
    const url = styleUrl(next);
    if (!map || !url) {
      setTilesFailed(true);
      return;
    }
    styleIdRef.current = next;
    setStyleId(next);
    saveStyle(next);
    closePopup();
    map.setStyle(url, { diff: false });
  }

  // Keep camera and data in sync without recreating anything.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
    if (source) source.setData(geojson as unknown as Parameters<GeoJSONSource["setData"]>[0]);
  }, [geojson, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const source = map.getSource(HOTSPOT_SOURCE) as GeoJSONSource | undefined;
    if (source) {
      source.setData(hotspotGeojson as unknown as Parameters<GeoJSONSource["setData"]>[0]);
    }
    if (map.getLayer("hotspot-circles")) {
      map.setLayoutProperty("hotspot-circles", "visibility", showHotspots ? "visible" : "none");
    }
  }, [hotspotGeojson, showHotspots, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !focus) return;
    map.flyTo({ center: focus, zoom: Math.max(map.getZoom(), 14), duration: 800 });
  }, [focus, ready]);

  // Draggable pick pin.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickMode) {
      pickMarkerRef.current?.remove();
      pickMarkerRef.current = null;
      return;
    }
    if (!markerPosition) {
      pickMarkerRef.current?.remove();
      pickMarkerRef.current = null;
      return;
    }

    const element = document.createElement("div");
    element.style.width = "26px";
    element.style.height = "26px";
    element.style.borderRadius = "999px";
    element.style.background = "var(--orange, #C2410C)";
    element.style.border = "3px solid #FFFFFF";
    element.style.boxShadow = "0 0 0 6px rgba(194,65,12,0.22)";
    element.title = "Drag to move the pin";

    if (!pickMarkerRef.current) {
      pickMarkerRef.current = new Marker({ element, draggable: true })
        .setLngLat([markerPosition.lng, markerPosition.lat])
        .addTo(map);
      pickMarkerRef.current.on("dragend", () => {
        const position = pickMarkerRef.current?.getLngLat();
        if (position) {
          handlersRef.current.onPick?.({ lng: position.lng, lat: position.lat });
        }
      });
    } else {
      pickMarkerRef.current.setLngLat([markerPosition.lng, markerPosition.lat]);
    }
    map.flyTo({ center: [markerPosition.lng, markerPosition.lat], zoom: 16, duration: 600 });
  }, [pickMode, markerPosition]);

  // Current-location dot plus an accuracy circle.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!myLocation) {
      locationMarkerRef.current?.remove();
      locationMarkerRef.current = null;
      const source = map.getSource(LOCATION_SOURCE) as GeoJSONSource | undefined;
      source?.setData({ type: "FeatureCollection", features: [] } as never);
      return;
    }

    if (!locationMarkerRef.current) {
      const element = document.createElement("div");
      element.style.width = "18px";
      element.style.height = "18px";
      element.style.borderRadius = "999px";
      element.style.background = "#2563EB";
      element.style.border = "3px solid #FFFFFF";
      element.style.boxShadow = "0 0 0 5px rgba(37,99,235,0.2)";
      element.title = "Your location";
      locationMarkerRef.current = new Marker({ element })
        .setLngLat([myLocation.lng, myLocation.lat])
        .addTo(map);
    } else {
      locationMarkerRef.current.setLngLat([myLocation.lng, myLocation.lat]);
    }

    if (ready) attachAccuracy(map);
    map.flyTo({ center: [myLocation.lng, myLocation.lat], zoom: 15, duration: 700 });
  }, [myLocation, ready]);

  function recenter() {
    const map = mapRef.current;
    if (!map) return;
    if (myLocation) {
      map.flyTo({ center: [myLocation.lng, myLocation.lat], zoom: 15, duration: 600 });
    } else if (focus) {
      map.flyTo({ center: focus, zoom: Math.max(map.getZoom(), 14), duration: 600 });
    }
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[20px] border border-[var(--border-strong)]",
        defaultStyle === "night" ? "bg-[var(--navy)]" : "bg-[var(--soft-fill)]",
        className,
      )}
    >
      <div
        ref={containerRef}
        className="h-full min-h-[320px] w-full"
        aria-label="Map of civic reports. Use the + and - buttons to zoom."
      />

      {showStyleSwitch ? (
        <div className="absolute left-3 top-3 z-10 flex flex-wrap gap-1 rounded-full border border-black/10 bg-white/95 p-1 shadow-sm">
          {MAP_STYLES.map((style) => (
            <button
              key={style.id}
              type="button"
              onClick={() => changeStyle(style.id)}
              aria-pressed={styleId === style.id}
              className={cn(
                "min-h-9 rounded-full px-3 text-xs font-semibold transition-colors",
                styleId === style.id
                  ? "bg-[var(--navy)] text-white"
                  : "text-[var(--navy)] hover:bg-[var(--soft-fill)]",
              )}
            >
              {style.label}
            </button>
          ))}
        </div>
      ) : null}

      <button
        type="button"
        onClick={recenter}
        className="absolute bottom-3 right-3 z-10 grid h-11 w-11 place-items-center rounded-full border border-black/10 bg-white text-[var(--navy)] shadow-sm hover:bg-[var(--soft-fill)]"
        aria-label="Centre the map on my location"
      >
        <LocateFixed className="h-5 w-5" aria-hidden />
      </button>

      {!pickMode ? (
        <div className="map-legend absolute bottom-3 left-3 z-10 max-w-[calc(100%-4.5rem)]">
          <span>
            <span className="legend-dot" style={{ background: PIN_URGENT }} aria-hidden />
            Urgent
          </span>
          <span>
            <span className="legend-dot" style={{ background: PIN_OPEN }} aria-hidden />
            Being looked at
          </span>
          <span>
            <span className="legend-dot" style={{ background: PIN_FIXED }} aria-hidden />
            Fixed
          </span>
        </div>
      ) : null}

      {notice ? (
        <div className="absolute inset-x-3 top-16 z-10 flex items-start gap-2 rounded-2xl border border-[#E9C98B] bg-[#FDF0D5] px-3 py-2 text-sm text-[var(--status-fixing)]">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {notice}
        </div>
      ) : null}

      {tilesFailed ? (
        <div className="pointer-events-none absolute inset-x-3 top-16 z-10 rounded-2xl border border-[#E7B3AA] bg-white/95 px-3 py-2 text-sm font-medium text-[var(--status-urgent)]">
          Map tiles could not load. The report list shows the same information.
        </div>
      ) : null}

      {pickMode ? (
        <p className="pointer-events-none absolute inset-x-3 bottom-3 rounded-2xl bg-[var(--navy)]/90 px-3 py-2 text-center text-sm text-white">
          Tap the map or drag the pin to set the exact place.
        </p>
      ) : null}
    </div>
  );
}

export default ComplaintMap;
