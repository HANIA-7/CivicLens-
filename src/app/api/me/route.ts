import { getSessionUser } from "@/server/guards";
import { ok } from "@/server/responses";
import { getSupabaseAdmin } from "@/server/supabase-admin";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return ok({ user: null, profile: null });

  const admin = getSupabaseAdmin();
  const { data } = await admin
    .from("profiles")
    .select("id, full_name, email, role, avatar_url, created_at")
    .eq("id", user.id)
    .maybeSingle();

  return ok({ user, profile: data ?? null });
}
