import { envPresence } from "@/lib/env";
import { ok } from "@/server/responses";

export const dynamic = "force-dynamic";

/** Reports only whether variables are present. Never returns values. */
export async function GET() {
  const presence = envPresence();
  const required = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"];
  const allRequiredPresent = required.every((name) => presence[name]);

  return ok(
    {
      status: allRequiredPresent ? "ok" : "degraded",
      env: presence,
    },
    { checkedAt: new Date().toISOString() },
  );
}
