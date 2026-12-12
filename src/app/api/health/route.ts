import { env, envPresence } from "@/lib/env";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/server/supabase-admin";
import { ok } from "@/server/responses";

export const dynamic = "force-dynamic";

function hostOf(value: string | undefined): string | null {
  try {
    return value ? new URL(value).hostname : null;
  } catch {
    return null;
  }
}

/**
 * Reports whether variables are present, whether the database answers and
 * whether the Supabase URL points at the project instead of at this site.
 * Never returns values, only hosts and booleans.
 */
export async function GET() {
  const presence = envPresence();
  const required = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"];
  const allRequiredPresent = required.every((name) => presence[name]);

  const supabaseHost = hostOf(env.supabaseUrl);
  // A Supabase URL that points at the deployed site (or any Vercel host) is a
  // configuration mistake: auth and data calls would hit this app instead.
  const pointsAtThisSite = Boolean(supabaseHost && /(^|\.)vercel\.app$/i.test(supabaseHost));

  let dataReadable = false;
  if (isSupabaseAdminConfigured() && !pointsAtThisSite) {
    const { error } = await getSupabaseAdmin()
      .from("complaints")
      .select("id", { count: "exact", head: true });
    dataReadable = !error;
  }

  return ok(
    {
      status: allRequiredPresent && dataReadable && !pointsAtThisSite ? "ok" : "degraded",
      env: presence,
      database: dataReadable ? "ok" : "unreachable",
      supabaseHost,
      problem: pointsAtThisSite
        ? "NEXT_PUBLIC_SUPABASE_URL points at this deployment instead of the Supabase project."
        : null,
    },
    { checkedAt: new Date().toISOString() },
  );
}
