import { requireAdmin } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { uuidSchema } from "@/validators/common";
import { priorityOverrideSchema } from "@/validators/complaint";
import { overridePriority } from "@/server/services/admin";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body = priorityOverrideSchema.parse(await request.json());
    const complaint = await overridePriority({
      complaintId: uuidSchema.parse(id),
      admin,
      severity: body.severity,
      priorityScore: body.priority_score,
      remarks: body.remarks,
    });
    return ok(complaint);
  } catch (error) {
    return handleRouteError(error, "PATCH /api/admin/complaints/[id]/priority");
  }
}
