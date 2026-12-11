import { requireUser } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { nearbyQuerySchema } from "@/validators/complaint";
import { nearbyComplaints } from "@/server/services/geospatial";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireUser();
    const url = new URL(request.url);
    const query = nearbyQuerySchema.parse(Object.fromEntries(url.searchParams));
    const items = await nearbyComplaints(query);
    return ok(items, { count: items.length, radiusM: query.radius });
  } catch (error) {
    return handleRouteError(error, "GET /api/map/nearby");
  }
}
