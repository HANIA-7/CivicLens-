"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Crosshair, Layers, Loader2, MapPin } from "lucide-react";
import type { Hotspot, PublicComplaint, SupportState } from "@/types";
import {
  CATEGORY_LABELS,
  HOTSPOT_MIN_REPORTS,
  STATUSES,
  STATUS_LABELS,
} from "@/lib/constants";
import { api, ApiClientError } from "@/services/api-client";
import { formatRelative } from "@/lib/utils";
import { reportLink } from "@/lib/map-links";
import { StatusBadge, SeverityBadge, CategoryTag } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/badge";
import { MapView } from "./map-view";
import { MeTooButton } from "@/components/complaints/me-too-button";

export function MapExplorer({
  items,
  isAdmin,
  initialHotspots = [],
}: {
  items: PublicComplaint[];
  isAdmin: boolean;
  initialHotspots?: Hotspot[];
}) {
  const [status, setStatus] = useState<string>("");
  const [category, setCategory] = useState<string>("");
  const [debouncedStatus, setDebouncedStatus] = useState(status);
  const [debouncedCategory, setDebouncedCategory] = useState(category);
  const [feed, setFeed] = useState<PublicComplaint[]>(items);
  const [loading, setLoading] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [showHotspots, setShowHotspots] = useState(false);
  const [hotspots, setHotspots] = useState<Hotspot[]>(initialHotspots);
  const [hotspotError, setHotspotError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PublicComplaint | null>(null);
  const [focus, setFocus] = useState<[number, number] | null>(null);
  const [myLocation, setMyLocation] = useState<{ lng: number; lat: number; accuracy?: number } | null>(
    null,
  );
  const [locating, setLocating] = useState(false);
  const [supportMessage, setSupportMessage] = useState<string | null>(null);
  const skipFirstFetch = useRef(true);

  // Debounce filter changes so a tap does not refetch on every key or click.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedStatus(status);
      setDebouncedCategory(category);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [status, category]);

  useEffect(() => {
    if (skipFirstFetch.current) {
      skipFirstFetch.current = false;
      if (!debouncedStatus && !debouncedCategory) return;
    }
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (debouncedStatus) params.set("status", debouncedStatus);
    if (debouncedCategory) params.set("category", debouncedCategory);

    setLoading(true);
    setFeedError(null);
    api
      .get<PublicComplaint[]>(`/api/map/complaints?${params.toString()}`)
      .then((result) => {
        if (!controller.signal.aborted) setFeed(result);
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setFeedError(
          caught instanceof ApiClientError
            ? caught.message
            : "Could not load the map. Please try again.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [debouncedStatus, debouncedCategory]);

  const visible = useMemo(
    () =>
      feed.filter(
        (item) =>
          (!status || item.status === status) && (!category || item.category === category),
      ),
    [feed, status, category],
  );

  const locateMe = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setHotspotError("This browser cannot read your location.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = {
          lng: position.coords.longitude,
          lat: position.coords.latitude,
          accuracy: position.coords.accuracy,
        };
        setMyLocation(next);
        setFocus([next.lng, next.lat]);
        setLocating(false);
      },
      () => {
        setLocating(false);
        setHotspotError("Location permission was denied. You can still pan the map.");
      },
      { timeout: 10_000, enableHighAccuracy: true },
    );
  }, []);

  async function toggleHotspots() {
    const next = !showHotspots;
    setShowHotspots(next);
    if (!next) return;
    setHotspotError(null);
    try {
      const result = await api.get<Hotspot[]>("/api/map/hotspots");
      setHotspots(result);
    } catch {
      setHotspotError("Hotspots could not be loaded. Please try again.");
    }
  }

  const handleMeToo = useCallback(async (item: PublicComplaint) => {
    setSupportMessage(null);
    try {
      const result = await api.post<SupportState>(`/api/complaints/${item.id}/support`);
      setFeed((current) =>
        current.map((entry) =>
          entry.id === item.id
            ? { ...entry, supporters_count: result.supporters, supported: result.supported }
            : entry,
        ),
      );
      setSelected((current) =>
        current && current.id === item.id
          ? { ...current, supporters_count: result.supporters, supported: result.supported }
          : current,
      );
    } catch (caught) {
      setSupportMessage(
        caught instanceof ApiClientError ? caught.message : "Could not save your Me too.",
      );
    }
  }, []);

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[1.7fr_1fr]">
      <div className="flex min-w-0 flex-col gap-3 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filters">
          <button
            type="button"
            onClick={() => setStatus("")}
            aria-pressed={status === ""}
            className={`min-h-11 rounded-full border-2 px-4 text-sm font-semibold ${
              status === ""
                ? "border-[var(--navy)] bg-[var(--navy)] text-white"
                : "border-[var(--border-strong)] bg-white text-[var(--navy)]"
            }`}
          >
            All
          </button>
          {STATUSES.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatus(value)}
              aria-pressed={status === value}
              className={`min-h-11 rounded-full border-2 px-4 text-sm font-semibold ${
                status === value
                  ? "border-[var(--navy)] bg-[var(--navy)] text-white"
                  : "border-[var(--border-strong)] bg-white text-[var(--navy)]"
              }`}
            >
              {STATUS_LABELS[value]}
            </button>
          ))}
        </div>

        <div className="flex min-w-0 max-w-full gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setCategory("")}
            aria-pressed={category === ""}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${
              category === "" ? "bg-[var(--navy)] text-white" : "bg-white text-[var(--navy)]"
            }`}
          >
            Every category
          </button>
          {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setCategory(value)}
              aria-pressed={category === value}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${
                category === value ? "bg-[var(--navy)] text-white" : "bg-[var(--soft-fill)] text-[var(--navy)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={locateMe} disabled={locating}>
            {locating ? <Loader2 className="animate-spin" aria-hidden /> : <Crosshair aria-hidden />}
            {locating ? "Finding you…" : "Locate me"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={showHotspots ? "default" : "outline"}
            onClick={() => void toggleHotspots()}
            aria-pressed={showHotspots}
          >
            <Layers aria-hidden />
            Hotspots
          </Button>
          {loading ? (
            <span className="flex items-center gap-1 text-sm text-[var(--muted-text)]">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Loading pins…
            </span>
          ) : null}
        </div>

        <MapView
          items={visible}
          hotspots={hotspots}
          showHotspots={showHotspots}
          onSelect={setSelected}
          onMeToo={handleMeToo}
          isAdmin={isAdmin}
          myLocation={myLocation}
          focus={focus}
          className="h-[520px]"
        />

        {feedError ? (
          <p role="alert" className="text-sm font-medium text-[var(--status-urgent)]">
            {feedError}{" "}
            <button type="button" className="underline" onClick={() => setStatus(status)}>
              Try again
            </button>
          </p>
        ) : null}
        {hotspotError ? (
          <p role="alert" className="text-sm font-medium text-[var(--status-fixing)]">
            {hotspotError}
          </p>
        ) : null}
        {supportMessage ? (
          <p role="alert" className="text-sm font-medium text-[var(--status-urgent)]">
            {supportMessage}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-3">
        {selected ? (
          <div className="slide-up flex flex-col gap-2 rounded-[20px] border border-[var(--border-strong)] bg-white p-4">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryTag category={selected.category} />
              <StatusBadge status={selected.status} />
              <SeverityBadge severity={selected.severity} />
            </div>
            <h2 className="font-heading text-lg font-bold text-[var(--navy)]">{selected.title}</h2>
            <p className="text-sm text-[var(--muted-text)]">
              Reported {formatRelative(selected.created_at)}
            </p>
            {(() => {
              const href = reportLink({
                id: selected.id,
                isOwner: selected.is_owner,
                isAdmin,
              });
              if (href) {
                return (
                  <Button asChild size="sm">
                    <Link href={href}>
                      {isAdmin ? "Open in admin view" : "Open details"}
                    </Link>
                  </Button>
                );
              }
              return (
                <div className="flex flex-col gap-2 rounded-2xl bg-[var(--page)] px-3 py-2">
                  <Link
                    href={reportLink({ id: selected.id })}
                    className="text-sm font-semibold text-[var(--primary)] underline underline-offset-4"
                  >
                    Open the full report
                  </Link>
                  {selected.status !== "resolved" && selected.status !== "rejected" ? (
                    <MeTooButton
                      complaintId={selected.id}
                      initialCount={selected.supporters_count ?? 0}
                      initialSupported={Boolean(selected.supported)}
                    />
                  ) : null}
                </div>
              );
            })()}
          </div>
        ) : (
          <p className="flex items-center gap-2 rounded-[20px] border border-dashed border-[var(--border-strong)] bg-white px-4 py-5 text-sm text-[var(--muted-text)]">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden />
            Tap a pin to see the details.
          </p>
        )}

        {showHotspots && hotspots.length === 0 ? (
          <p className="rounded-[20px] border border-dashed border-[var(--border-strong)] bg-white px-4 py-5 text-sm text-[var(--muted-text)]">
            Needs at least {HOTSPOT_MIN_REPORTS} nearby reports.
          </p>
        ) : null}

        <div className="rounded-[20px] border border-[var(--border-strong)] bg-white p-3">
          <p className="px-1 pb-2 text-xs font-bold uppercase tracking-wide text-[var(--muted-text)]">
            {visible.length} report{visible.length === 1 ? "" : "s"}
            {showHotspots && hotspots.length > 0 ? ` · ${hotspots.length} hotspots` : ""}
          </p>
          {visible.length === 0 ? (
            <EmptyState
              title="No reports here"
              description="Try another filter, or report the first issue in this area."
            />
          ) : (
            <ul className="flex max-h-[380px] flex-col gap-1 overflow-y-auto">
              {visible.slice(0, 60).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(item);
                      setFocus([item.longitude, item.latitude]);
                    }}
                    className="w-full rounded-2xl px-3 py-2 text-left hover:bg-[var(--page)]"
                  >
                    <span className="block truncate text-sm font-semibold text-[var(--navy)]">
                      {item.title}
                    </span>
                    <span className="block text-xs text-[var(--muted-text)]">
                      {CATEGORY_LABELS[item.category]} · {STATUS_LABELS[item.status]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
