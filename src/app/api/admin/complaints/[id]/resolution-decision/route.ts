import { requireAdmin } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { decideResolution } from "@/server/services/resolution";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const result = await decideResolution({ complaintId: id, admin, input: body });
    return ok(result);
  } catch (error) {
    return handleRouteError(error, "PATCH /api/admin/complaints/[id]/resolution-decision");
  }
}
