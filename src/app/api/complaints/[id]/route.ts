import { requireUser } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { complaintUpdateSchema } from "@/validators/complaint";
import { uuidSchema } from "@/validators/common";
import { deleteOwnComplaint, updateOwnComplaint } from "@/server/services/complaint";
import { getReportDetail } from "@/server/services/report-view";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    // Whitelisted fields only: another citizen can read a report, never its
    // private columns.
    const complaint = await getReportDetail(uuidSchema.parse(id), user);
    return ok(complaint);
  } catch (error) {
    return handleRouteError(error, "GET /api/complaints/[id]");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = complaintUpdateSchema.parse(await request.json());
    const complaint = await updateOwnComplaint({
      complaintId: uuidSchema.parse(id),
      viewer: user,
      title: body.title,
      description: body.description,
    });
    return ok(complaint);
  } catch (error) {
    return handleRouteError(error, "PATCH /api/complaints/[id]");
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const result = await deleteOwnComplaint(uuidSchema.parse(id), user.id);
    return ok(result);
  } catch (error) {
    return handleRouteError(error, "DELETE /api/complaints/[id]");
  }
}
