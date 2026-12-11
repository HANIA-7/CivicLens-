import { requireUser } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { z } from "zod";
import { uuidSchema } from "@/validators/common";
import { analyzeComplaint } from "@/server/services/ai";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const bodySchema = z.object({ complaintId: uuidSchema });

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = bodySchema.parse(await request.json());
    const result = await analyzeComplaint({ complaintId: body.complaintId, viewer: user });
    return ok(result);
  } catch (error) {
    return handleRouteError(error, "POST /api/ai/analyze");
  }
}
