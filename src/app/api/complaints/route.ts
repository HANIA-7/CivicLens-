import { REPORT_RATE_LIMIT_PER_HOUR } from "@/lib/constants";
import { requireUser } from "@/server/guards";
import { getSupabaseAdmin } from "@/server/supabase-admin";
import { badRequest, phoneRequired, rateLimited } from "@/server/errors";
import { created, handleRouteError, paginated } from "@/server/responses";
import { complaintInputSchema } from "@/validators/complaint";
import { complaintFilterSchema, paginationSchema } from "@/validators/common";
import { createComplaint, listComplaints } from "@/server/services/complaint";
import { validateImageFile } from "@/server/services/image";
import { buildImagePath, deleteComplaintImage, uploadComplaintImage } from "@/server/services/storage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const url = new URL(request.url);
    const filters = complaintFilterSchema.parse(Object.fromEntries(url.searchParams));
    const pagination = paginationSchema.parse(Object.fromEntries(url.searchParams));

    const result = await listComplaints({ filters, pagination, userId: user.id });
    return paginated(result.items, result.page, result.pageSize, result.total);
  } catch (error) {
    return handleRouteError(error, "GET /api/complaints");
  }
}

export async function POST(request: Request) {
  let uploadedPath: string | null = null;

  try {
    const user = await requireUser();
    const admin = getSupabaseAdmin();

    // A report needs a contact number on the profile. The number is a snapshot:
    // later edits to the profile never change an existing report.
    const { data: profileRow } = await admin
      .from("profiles")
      .select("phone")
      .eq("id", user.id)
      .maybeSingle();
    const reporterPhone = (profileRow as { phone: string | null } | null)?.phone ?? null;
    if (!reporterPhone) {
      throw phoneRequired(
        "Add your mobile number before you send a report. It goes on your profile and is shared only with admins.",
      );
    }

    // Create rate limit, measured from the database.
    const oneHourAgo = new Date(Date.now() - 3_600_000).toISOString();
    const { count } = await admin
      .from("complaints")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", oneHourAgo);

    if ((count ?? 0) >= REPORT_RATE_LIMIT_PER_HOUR) {
      throw rateLimited("You reached the limit of 10 reports per hour. Please try again later.");
    }

    const formData = await request.formData().catch(() => {
      throw badRequest("The report must be sent as a form with a photo");
    });

    const photo = formData.get("photo");
    if (!(photo instanceof File)) throw badRequest("A photo is required");

    const raw = {
      title: String(formData.get("title") ?? ""),
      description: String(formData.get("description") ?? ""),
      category: (String(formData.get("category") ?? "other") || "other") as string,
      latitude: String(formData.get("latitude") ?? ""),
      longitude: String(formData.get("longitude") ?? ""),
      address_text: formData.get("address_text") ? String(formData.get("address_text")) : undefined,
    };

    const parsed = complaintInputSchema.parse({
      ...raw,
      latitude: Number(raw.latitude),
      longitude: Number(raw.longitude),
    });

    const bytes = new Uint8Array(await photo.arrayBuffer());
    const detected = validateImageFile({ size: bytes.byteLength, bytes });

    // The client sends one key per submission attempt. A repeat click returns
    // the report that already exists instead of creating a second one.
    const keyRaw = String(formData.get("idempotency_key") ?? "");
    const keyValid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(keyRaw);
    const complaintId = keyValid ? keyRaw : crypto.randomUUID();
    uploadedPath = buildImagePath(user.id, complaintId, detected.extension);

    await uploadComplaintImage({
      path: uploadedPath,
      bytes,
      contentType: detected.mime,
    });

    const complaint = await createComplaint(user.id, {
      id: complaintId,
      title: parsed.title,
      description: parsed.description,
      category: parsed.category,
      latitude: parsed.latitude,
      longitude: parsed.longitude,
      addressText: parsed.address_text,
      imagePath: uploadedPath,
      reporterPhone,
    });

    if (complaint.id !== complaintId) {
      // The same request was already saved: drop the second upload.
      await deleteComplaintImage(uploadedPath);
    }
    uploadedPath = null;

    return created({ ...complaint, image_url: null });
  } catch (error) {
    // If the row was not created, remove the orphaned image.
    if (uploadedPath) await deleteComplaintImage(uploadedPath);
    return handleRouteError(error, "POST /api/complaints");
  }
}
