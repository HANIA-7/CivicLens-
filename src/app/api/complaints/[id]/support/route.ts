import { requireUser } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { getSupportState, addSupport, removeSupport } from "@/server/services/support";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    return ok(await getSupportState(id, user.id));
  } catch (error) {
    return handleRouteError(error, "GET /api/complaints/[id]/support");
  }
}

export async function POST(_request: Request, context: Context) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    return ok(await addSupport({ complaintId: id, viewer: user }));
  } catch (error) {
    return handleRouteError(error, "POST /api/complaints/[id]/support");
  }
}

export async function DELETE(_request: Request, context: Context) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    return ok(await removeSupport({ complaintId: id, viewer: user }));
  } catch (error) {
    return handleRouteError(error, "DELETE /api/complaints/[id]/support");
  }
}
