import { requireUser } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { hotspotQuerySchema } from "@/validators/complaint";
import { civicHotspots } from "@/server/services/geospatial";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireUser();
    const url = new URL(request.url);
    const query = hotspotQuerySchema.parse(Object.fromEntries(url.searchParams));
    const hotspots = await civicHotspots(query);
    return ok(hotspots, { count: hotspots.length, radiusM: query.radius, days: query.days });
  } catch (error) {
    return handleRouteError(error, "GET /api/map/hotspots");
  }
}
