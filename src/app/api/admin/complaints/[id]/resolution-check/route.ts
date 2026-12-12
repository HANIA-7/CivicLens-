import { requireAdmin } from "@/server/guards";
import { created, handleRouteError } from "@/server/responses";
import { badRequest } from "@/server/errors";
import { createResolutionCheck } from "@/server/services/resolution";
import { validateImageFile } from "@/server/services/image";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;

    const formData = await request.formData().catch(() => {
      throw badRequest("Send the after photo as a form field called photo");
    });
    const photo = formData.get("photo");
    if (!(photo instanceof File)) throw badRequest("An after photo is required");

    const bytes = new Uint8Array(await photo.arrayBuffer());
    const detected = validateImageFile({ size: bytes.byteLength, bytes });

    const result = await createResolutionCheck({
      complaintId: id,
      admin,
      bytes,
      mime: detected.mime,
      extension: detected.extension,
    });

    return created(result, result.warning ? { warning: result.warning } : undefined);
  } catch (error) {
    return handleRouteError(error, "POST /api/admin/complaints/[id]/resolution-check");
  }
}
