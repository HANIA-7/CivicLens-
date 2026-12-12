import { z } from "zod";
import { requireUser } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { similarOpenReports } from "@/server/services/support";
import { enforceHourlyLimit } from "@/server/services/usage";
import { categorySchema, latitudeSchema, longitudeSchema } from "@/validators/common";
import { SUPPORT_RATE_LIMIT_PER_HOUR } from "@/lib/constants";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  category: categorySchema,
});

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const url = new URL(request.url);
    const query = querySchema.parse({
      latitude: Number(url.searchParams.get("latitude")),
      longitude: Number(url.searchParams.get("longitude")),
      category: url.searchParams.get("category") ?? undefined,
    });

    await enforceHourlyLimit({
      userId: user.id,
      kind: "similar",
      limit: SUPPORT_RATE_LIMIT_PER_HOUR,
      message: "Too many nearby checks. Please wait a moment and try again.",
    });

    const items = await similarOpenReports({
      latitude: query.latitude,
      longitude: query.longitude,
      category: query.category,
      viewerId: user.id,
    });
    return ok(items);
  } catch (error) {
    return handleRouteError(error, "GET /api/complaints/similar");
  }
}
