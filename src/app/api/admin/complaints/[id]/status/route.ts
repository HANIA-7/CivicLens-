import { requireAdmin } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { uuidSchema } from "@/validators/common";
import { statusChangeSchema } from "@/validators/complaint";
import { changeStatus } from "@/server/services/admin";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body = statusChangeSchema.parse(await request.json());
    const complaint = await changeStatus({
      complaintId: uuidSchema.parse(id),
      admin,
      status: body.status,
      remarks: body.remarks,
    });
    return ok(complaint);
  } catch (error) {
    return handleRouteError(error, "PATCH /api/admin/complaints/[id]/status");
  }
}
