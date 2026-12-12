import { requireUser } from "@/server/guards";
import { publicMapFeed } from "@/server/services/geospatial";
import { civicHotspots } from "@/server/services/geospatial";
import { MapExplorer } from "@/components/maps/map-explorer";
import { PageHeader } from "@/components/layout/page-parts";
import { HOTSPOT_MIN_REPORTS } from "@/lib/constants";

export const metadata = { title: "City map" };
export const dynamic = "force-dynamic";

export default async function MapPage() {
  const user = await requireUser();
  const [items, hotspots] = await Promise.all([
    publicMapFeed({ viewer: user }).catch(() => []),
    civicHotspots({ minReports: HOTSPOT_MIN_REPORTS }).catch(() => []),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="City map"
        title="See what is happening around you"
        description={`Every pin is a real report. Hotspots need at least ${HOTSPOT_MIN_REPORTS} nearby reports.`}
      />
      <MapExplorer items={items} isAdmin={user.role === "admin"} initialHotspots={hotspots} />
    </div>
  );
}
