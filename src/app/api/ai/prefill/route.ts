import { requireUser } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { badRequest } from "@/server/errors";
import { prefillFromPhoto } from "@/server/services/ai-prefill";
import { validateImageFile } from "@/server/services/image";
import { enforceHourlyLimit } from "@/server/services/usage";
import { AI_PREFILL_RATE_LIMIT_PER_HOUR } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const user = await requireUser();

    const formData = await request.formData().catch(() => {
      throw badRequest("Send the photo as a form field called photo");
    });
    const photo = formData.get("photo");
    if (!(photo instanceof File)) throw badRequest("A photo is required");

    const bytes = new Uint8Array(await photo.arrayBuffer());
    const detected = validateImageFile({ size: bytes.byteLength, bytes });

    await enforceHourlyLimit({
      userId: user.id,
      kind: "prefill",
      limit: AI_PREFILL_RATE_LIMIT_PER_HOUR,
      message: "You used the photo assist many times this hour. Please type the details.",
    });

    const result = await prefillFromPhoto({
      userId: user.id,
      bytes,
      mimeType: detected.mime,
    });
    return ok(result);
  } catch (error) {
    return handleRouteError(error, "POST /api/ai/prefill");
  }
}
