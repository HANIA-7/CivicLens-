import { requireUser } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { uuidSchema } from "@/validators/common";
import { findDuplicates } from "@/server/services/duplicate";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const candidates = await findDuplicates(uuidSchema.parse(id), user);
    return ok(candidates, { checkedAt: new Date().toISOString() });
  } catch (error) {
    return handleRouteError(error, "GET /api/complaints/[id]/duplicates");
  }
}
