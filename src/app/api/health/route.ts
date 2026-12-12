import { env, envPresence } from "@/lib/env";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/server/supabase-admin";
import { ok } from "@/server/responses";

export const dynamic = "force-dynamic";

/** Reports only whether variables are present and whether the database answers. */
export async function GET() {
  const presence = envPresence();
  const required = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"];
  const allRequiredPresent = required.every((name) => presence[name]);

  let dataReadable = false;
  if (isSupabaseAdminConfigured()) {
    const { error } = await getSupabaseAdmin()
      .from("complaints")
      .select("id", { count: "exact", head: true });
    dataReadable = !error;
  }

  let supabaseHost: string | null = null;
  try {
    supabaseHost = new URL(env.supabaseUrl ?? "").hostname;
  } catch {
    supabaseHost = null;
  }

  return ok(
    {
      status: allRequiredPresent && dataReadable ? "ok" : "degraded",
      env: presence,
      database: dataReadable ? "ok" : "unreachable",
      supabaseHost,
    },
    { checkedAt: new Date().toISOString() },
  );
}
