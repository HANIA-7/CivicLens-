import { requireAdmin } from "@/server/guards";
import { civicHotspots, publicMapFeed } from "@/server/services/geospatial";
import { MapExplorer } from "@/components/maps/map-explorer";
import { PageHeader } from "@/components/layout/page-parts";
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
      <PageHeader
        eyebrow="Admin map"
        title="Reports and hotspots"
        description="Pins open the admin view. Hotspot popups list the reports inside them."
      />
      <MapExplorer items={items} isAdmin initialHotspots={hotspots} />
    </div>
  );
}
