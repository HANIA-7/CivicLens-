import "server-only";
import { DUPLICATE_MIN_SCORE } from "@/lib/constants";
import type { Category, DuplicateCandidate, SessionUserLike } from "./types";
import { getSupabaseAdmin } from "../supabase-admin";
import { AppError } from "../errors";
import { logger } from "../logger";
import { assertViewable } from "./complaint";

/**
 * Pure scoring helper, mirrors the SQL formula so the rule is testable.
 * score = 0.5 * distanceScore + 0.35 * textSimilarity + 0.15 * recencyScore
 */
export function duplicateScore(params: {
  distanceM: number;
  radiusM?: number;
  textSimilarity: number;
  ageDays: number;
  windowDays?: number;
}): number {
  const radius = params.radiusM ?? 150;
  const windowDays = params.windowDays ?? 60;

  const distanceScore = Math.max(0, 1 - params.distanceM / radius);
  const textScore = Math.max(0, Math.min(1, params.textSimilarity));
  const recencyScore = Math.max(0, Math.min(1, 1 - params.ageDays / windowDays));

  const score = 0.5 * distanceScore + 0.35 * textScore + 0.15 * recencyScore;
  return Math.round(score * 1000) / 1000;
}

export function buildMatchReason(params: {
  distanceM: number;
  textSimilarity: number;
  ageDays: number;
}): string {
  const pieces: string[] = [];
  pieces.push(`${Math.round(params.distanceM)} m away`);
  if (params.textSimilarity >= 0.8) pieces.push("very similar description");
  else if (params.textSimilarity >= 0.55) pieces.push("similar description");
  else pieces.push("some matching words");
  pieces.push(params.ageDays < 1 ? "reported today" : `reported ${Math.round(params.ageDays)} days ago`);
  return pieces.join(", ");
}

export async function findDuplicates(
  complaintId: string,
  viewer: SessionUserLike,
): Promise<DuplicateCandidate[]> {
  await assertViewable(complaintId, viewer);
  const admin = getSupabaseAdmin();

  const { data, error } = await admin.rpc("find_duplicate_candidates", {
    p_complaint_id: complaintId,
  });

  if (error) {
    logger.error("find_duplicate_candidates failed", { message: error.message });
    throw new AppError("INTERNAL_ERROR", "Could not check for duplicates");
  }

  const rows = ((data ?? []) as Array<Record<string, unknown>>).filter(
    (row) => Number(row.similarity_score) >= DUPLICATE_MIN_SCORE,
  );

  const candidates: DuplicateCandidate[] = rows.map((row) => ({
    similar_complaint_id: row.similar_complaint_id as string,
    title: row.title as string,
    category: row.category as Category,
    status: row.status as DuplicateCandidate["status"],
    distance_m: Number(row.distance_m),
    similarity_score: Number(row.similarity_score),
    match_reason: (row.match_reason as string) ?? "",
    created_at: row.created_at as string,
  }));

  if (candidates.length > 0) {
    const { error: insertError } = await admin.from("duplicate_matches").upsert(
      candidates.map((candidate) => ({
        complaint_id: complaintId,
        similar_complaint_id: candidate.similar_complaint_id,
        similarity_score: candidate.similarity_score,
        match_reason: candidate.match_reason,
      })),
      { onConflict: "complaint_id,similar_complaint_id", ignoreDuplicates: true },
    );
    if (insertError) logger.warn("Could not store duplicate matches", { message: insertError.message });
  }

  return candidates;
}
