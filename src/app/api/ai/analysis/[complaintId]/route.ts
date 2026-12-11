import { requireUser } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { uuidSchema } from "@/validators/common";
import { getLatestAnalysis } from "@/server/services/ai";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ complaintId: string }> },
) {
  try {
    const user = await requireUser();
    const { complaintId } = await context.params;
    const analysis = await getLatestAnalysis(uuidSchema.parse(complaintId), user);
    return ok(analysis);
  } catch (error) {
    return handleRouteError(error, "GET /api/ai/analysis/[complaintId]");
  }
}
