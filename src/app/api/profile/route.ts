import { requireUser } from "@/server/guards";
import { getSupabaseAdmin } from "@/server/supabase-admin";
import { handleRouteError, ok } from "@/server/responses";
import { AppError } from "@/server/errors";
import { profilePatchSchema } from "@/validators/auth";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = profilePatchSchema.parse(await request.json());

    const patch: Record<string, string> = {};
    if (body.full_name !== undefined) patch.full_name = body.full_name;
    // The phone is a number the user typed. Nothing here marks it verified.
    if (body.phone !== undefined) patch.phone = body.phone;

    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from("profiles")
      .update(patch)
      .eq("id", user.id)
      .select("id, full_name, email, role, avatar_url, phone, phone_verified")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", "Could not update your profile");
    return ok(data);
  } catch (error) {
    return handleRouteError(error, "PATCH /api/profile");
  }
}

export async function GET() {
  try {
    const user = await requireUser();
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from("profiles")
      .select("id, full_name, email, role, avatar_url, phone, phone_verified")
      .eq("id", user.id)
      .maybeSingle();
    if (error) throw new AppError("INTERNAL_ERROR", "Could not load your profile");
    return ok(data ?? null);
  } catch (error) {
    return handleRouteError(error, "GET /api/profile");
  }
}
