import "server-only";
import { getSupabaseAdmin } from "../supabase-admin";
import { rateLimited } from "../errors";
import { logger } from "../logger";

export type UsageKind = "prefill" | "analysis" | "resolution_check" | "similar";

/**
 * Database-based hourly limit. Serverless instances share no memory, so the
 * counter must live in Postgres (ai_requests).
 */
export async function enforceHourlyLimit(params: {
  userId: string;
  kind: UsageKind;
  limit: number;
  message: string;
  complaintId?: string | null;
}): Promise<void> {
  const admin = getSupabaseAdmin();
  const oneHourAgo = new Date(Date.now() - 3_600_000).toISOString();

  const { count, error } = await admin
    .from("ai_requests")
    .select("id", { count: "exact", head: true })
    .eq("user_id", params.userId)
    .eq("kind", params.kind)
    .gte("created_at", oneHourAgo);

  if (error) {
    // A broken counter must not block the person: log it and continue.
    logger.warn("Usage limit check failed", { message: error.message });
    return;
  }

  if ((count ?? 0) >= params.limit) {
    await admin.from("ai_requests").insert({
      user_id: params.userId,
      kind: params.kind,
      complaint_id: params.complaintId ?? null,
      status: "rate_limited",
    });
    throw rateLimited(params.message);
  }

  await admin.from("ai_requests").insert({
    user_id: params.userId,
    kind: params.kind,
    complaint_id: params.complaintId ?? null,
    status: "ok",
  });
}
