"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Crosshair, Layers } from "lucide-react";
import type { Hotspot, PublicComplaint } from "@/types";
import { CATEGORY_LABELS, STATUSES, STATUS_LABELS, SEVERITY_LABELS } from "@/lib/constants";
import { api } from "@/services/api-client";
import { formatRelative } from "@/lib/utils";
import { StatusBadge, SeverityBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { MapView } from "./map-view";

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
  const [showHotspots, setShowHotspots] = useState(false);
  const [hotspots, setHotspots] = useState<Hotspot[]>(initialHotspots);
  const [hotspotError, setHotspotError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PublicComplaint | null>(null);
  const [focus, setFocus] = useState<[number, number] | null>(null);

  const filtered = useMemo(
    () =>
      items.filter(
        (item) =>
          (!status || item.status === status) && (!category || item.category === category),
      ),
    [items, status, category],
  );

  async function loadHotspots() {
    const next = !showHotspots;
    setShowHotspots(next);
    if (!next || hotspots.length > 0) return;
    try {
      const result = await api.get<Hotspot[]>("/api/map/hotspots");
      setHotspots(result);
    } catch {
      setHotspotError("Hotspots could not be loaded.");
    }
  }

  function locateMe() {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (position) => setFocus([position.coords.longitude, position.coords.latitude]),
      () => setHotspotError("Location permission was denied."),
      { timeout: 8_000 },
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="h-9 rounded-full border border-[var(--pale-mist)] bg-white px-3 text-sm"
          >
            <option value="">All statuses</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {STATUS_LABELS[value]}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="h-9 rounded-full border border-[var(--pale-mist)] bg-white px-3 text-sm"
          >
            <option value="">All categories</option>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <Button type="button" size="sm" variant="outline" onClick={locateMe}>
            <Crosshair className="h-4 w-4" aria-hidden />
            Locate me
          </Button>
          <Button type="button" size="sm" variant={showHotspots ? "default" : "outline"} onClick={() => void loadHotspots()}>
            <Layers className="h-4 w-4" aria-hidden />
            Hotspots
          </Button>
        </div>

        <MapView
          items={filtered}
          hotspots={hotspots}
          showHotspots={showHotspots}
          onSelect={setSelected}
          focus={focus}
          className="h-[520px]"
        />
        {hotspotError ? (
          <p className="text-xs text-[var(--muted-text)]">{hotspotError}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-3">
        {selected ? (
          <div className="rounded-[1.25rem] border border-[var(--pale-mist)] bg-[var(--cloud)] p-4">
            <div className="flex items-center gap-2">
              <StatusBadge status={selected.status} />
              <SeverityBadge severity={selected.severity} />
            </div>
            <h2 className="mt-2 font-heading text-base font-semibold text-[var(--navy)]">
              {selected.title}
            </h2>
            <p className="mt-1 text-xs text-[var(--muted-text)]">
              {CATEGORY_LABELS[selected.category]} · reported {formatRelative(selected.created_at)}
            </p>
            {isAdmin || selected.is_owner ? (
              <Button asChild size="sm" className="mt-3">
                <Link href={`/complaints/${selected.id}`}>Open full report</Link>
              </Button>
            ) : (
              <p className="mt-3 rounded-xl bg-[var(--pale-mist)]/40 px-3 py-2 text-xs text-[var(--muted-text)]">
                Public view. Only the reporter and admins can open the full report.
              </p>
            )}
          </div>
        ) : (
          <p className="rounded-[1.25rem] border border-dashed border-[var(--pale-mist)] px-4 py-5 text-sm text-[var(--muted-text)]">
            Select a marker to see the details.
          </p>
        )}

        <div className="rounded-[1.25rem] border border-[var(--pale-mist)] bg-[var(--cloud)] p-3">
          <p className="px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
            {filtered.length} report{filtered.length === 1 ? "" : "s"}
            {showHotspots && hotspots.length > 0 ? ` · ${hotspots.length} hotspots` : ""}
          </p>
          <ul className="flex max-h-[380px] flex-col gap-1 overflow-y-auto">
            {filtered.slice(0, 60).map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(item);
                    setFocus([item.longitude, item.latitude]);
                  }}
                  className="w-full rounded-xl px-2 py-2 text-left hover:bg-[var(--pale-mist)]/40"
                >
                  <span className="block truncate text-sm font-medium text-[var(--navy)]">
                    {item.title}
                  </span>
                  <span className="block text-xs text-[var(--muted-text)]">
                    {CATEGORY_LABELS[item.category]} · {STATUS_LABELS[item.status]}
                    {item.severity ? ` · ${SEVERITY_LABELS[item.severity]}` : ""}
                  </span>
                </button>
              </li>
            ))}
            {filtered.length === 0 ? (
              <li className="px-2 py-3 text-sm text-[var(--muted-text)]">
                No reports match these filters.
              </li>
            ) : null}
          </ul>
        </div>
      </div>
    </div>
  );
}
