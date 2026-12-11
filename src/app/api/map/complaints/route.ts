import { getSessionUser } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { mapQuerySchema } from "@/validators/complaint";
import { publicMapFeed } from "@/server/services/geospatial";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    const url = new URL(request.url);
    const query = mapQuerySchema.parse(Object.fromEntries(url.searchParams));
    const items = await publicMapFeed({ ...query, viewer: user });
    return ok(items, { count: items.length });
  } catch (error) {
    return handleRouteError(error, "GET /api/map/complaints");
  }
}
