import { getSessionUser } from "@/server/guards";
import { publicMapFeed } from "@/server/services/geospatial";
import { MapExplorer } from "@/components/maps/map-explorer";

export const metadata = { title: "City map" };
export const dynamic = "force-dynamic";

export default async function MapPage() {
  const user = await getSessionUser();
  const items = await publicMapFeed({ viewer: user }).catch(() => []);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">City map</h1>
        <p className="mt-1 text-sm text-[var(--muted-text)]">
          Every open report in CivicLens. Other people’s reports show public details only.
        </p>
      </div>
      <MapExplorer items={items} isAdmin={user?.role === "admin"} />
    </div>
  );
}
