import { requireUser } from "@/server/guards";
import { getSupabaseAdmin } from "@/server/supabase-admin";
import { handleRouteError, ok } from "@/server/responses";
import { AppError } from "@/server/errors";
import { profileUpdateSchema } from "@/validators/auth";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = profileUpdateSchema.parse(await request.json());

    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from("profiles")
      .update({ full_name: body.full_name })
      .eq("id", user.id)
      .select("id, full_name, email, role, avatar_url")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", "Could not update your profile");
    return ok(data);
  } catch (error) {
    return handleRouteError(error, "PATCH /api/profile");
  }
}
