import { requireUser } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { uuidSchema } from "@/validators/common";
import { getHistory } from "@/server/services/complaint";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const history = await getHistory(uuidSchema.parse(id), user);
    return ok(history);
  } catch (error) {
    return handleRouteError(error, "GET /api/complaints/[id]/history");
  }
}
