import { requireAdmin } from "@/server/guards";
import { civicHotspots, publicMapFeed } from "@/server/services/geospatial";
import { MapExplorer } from "@/components/maps/map-explorer";
import { HOTSPOT_MIN_REPORTS } from "@/lib/constants";

export const metadata = { title: "Admin map" };
export const dynamic = "force-dynamic";

export default async function AdminMapPage() {
  const admin = await requireAdmin();
  const [items, hotspots] = await Promise.all([
    publicMapFeed({ viewer: admin }).catch(() => []),
    civicHotspots({ minReports: HOTSPOT_MIN_REPORTS }).catch(() => []),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">Map and hotspots</h1>
        <p className="mt-1 text-sm text-[var(--muted-text)]">
          Every non-rejected report. Turn on hotspots to see clustered areas.
        </p>
      </div>
      <MapExplorer items={items} isAdmin initialHotspots={hotspots} />
    </div>
  );
}
