import { handleRouteError, ok } from "@/server/responses";
import { getHomeFeed } from "@/server/services/home";

export const revalidate = 60;

export async function GET() {
  try {
    return ok(await getHomeFeed());
  } catch (error) {
    return handleRouteError(error, "GET /api/home");
  }
}
