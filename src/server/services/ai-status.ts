import "server-only";
import { getSupabaseAdmin } from "../supabase-admin";

export interface AiModelUsage {
  model: string;
  calls: number;
  successes: number;
  failures: number;
}

export interface AiBlockedModel {
  model: string;
  blockedUntil: string;
  lastError: string | null;
}

export interface AiStatus {
  windowHours: number;
  models: AiModelUsage[];
  blocked: AiBlockedModel[];
}

interface RequestRow {
  model: string | null;
  status: string;
}

/** Real numbers only: rows from ai_requests and ai_model_state. */
export function summariseAiUsage(
  rows: RequestRow[],
  blocked: AiBlockedModel[],
  windowHours = 24,
): AiStatus {
  const byModel = new Map<string, AiModelUsage>();
  for (const row of rows) {
    const model = row.model ?? "unknown";
    const entry = byModel.get(model) ?? { model, calls: 0, successes: 0, failures: 0 };
    entry.calls += 1;
    if (row.status === "ok") entry.successes += 1;
    else entry.failures += 1;
    byModel.set(model, entry);
  }

  return {
    windowHours,
    models: [...byModel.values()].sort((a, b) => b.calls - a.calls),
    blocked,
  };
}

export async function getAiStatus(hours = 24): Promise<AiStatus> {
  const admin = getSupabaseAdmin();
  const since = new Date(Date.now() - hours * 3_600_000).toISOString();

  const [requests, state] = await Promise.all([
    admin
      .from("ai_requests")
      .select("model, status")
      .gte("created_at", since)
      .limit(2000),
    admin
      .from("ai_model_state")
      .select("model, blocked_until, last_error")
      .gt("blocked_until", new Date().toISOString()),
  ]);

  const rows = (requests.data ?? []) as unknown as RequestRow[];
  const blocked = ((state.data ?? []) as unknown as Array<{
    model: string;
    blocked_until: string;
    last_error: string | null;
  }>).map((row) => ({
    model: row.model,
    blockedUntil: row.blocked_until,
    lastError: row.last_error,
  }));

  return summariseAiUsage(rows, blocked, hours);
}
