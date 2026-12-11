import { requireAdmin } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { getDashboardSummary } from "@/server/services/analytics";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    const summary = await getDashboardSummary();
    return ok(summary);
  } catch (error) {
    return handleRouteError(error, "GET /api/admin/dashboard");
  }
}
