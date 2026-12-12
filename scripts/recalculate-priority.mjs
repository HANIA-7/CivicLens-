#!/usr/bin/env node
/**
 * Recalculates the system priority of every report whose priority_source is
 * 'system'. Admin overrides are left alone.
 *
 * Usage: npm run recalc:priority
 * Reads the same variables as the app. Values are never printed.
 */
import { createClient } from "@supabase/supabase-js";
import { existsSync } from "node:fs";
import { config } from "dotenv";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) config({ path: file, quiet: true });
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.SUPABASE_SECRET_KEY?.trim();

if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY.");
  process.exit(1);
}

const SEVERITY_POINTS = { low: 10, medium: 25, high: 40, critical: 50 };
const CATEGORY_RISK = {
  roads_potholes: 10,
  water_supply: 10,
  waterlogging_drainage: 10,
  streetlights: 7,
  public_infrastructure: 7,
  garbage_sanitation: 5,
  other: 3,
};
const NEARBY_PER_REPORT = 5;
const NEARBY_MAX = 20;
const SUPPORT_PER_PERSON = 3;
const SUPPORT_MAX = 15;
const RECENCY_MAX = 10;
const RECENCY_DAYS = 7;

function compute(row, nearbyCount) {
  const created = new Date(row.created_at);
  const ageDays = Math.max(0, (Date.now() - created.getTime()) / 86_400_000);
  const severity = row.severity ? SEVERITY_POINTS[row.severity] ?? 0 : 0;
  const nearby = Math.min(Math.max(0, nearbyCount) * NEARBY_PER_REPORT, NEARBY_MAX);
  const supporters = Math.min(
    Math.max(0, row.supporters_count ?? 0) * SUPPORT_PER_PERSON,
    SUPPORT_MAX,
  );
  const recency =
    ageDays >= RECENCY_DAYS
      ? 0
      : Math.round(((RECENCY_DAYS - ageDays) / RECENCY_DAYS) * RECENCY_MAX * 100) / 100;
  const categoryRisk = CATEGORY_RISK[row.category] ?? CATEGORY_RISK.other;
  const rawTotal = severity + nearby + supporters + recency + categoryRisk;

  return {
    severity,
    nearbySimilar: nearby,
    supporters,
    recency,
    categoryRisk,
    total: Math.min(100, Math.round(rawTotal * 100) / 100),
    severityValue: row.severity,
    nearbySimilarReports: nearbyCount,
    supportersCount: row.supporters_count ?? 0,
    ageDays: Math.round(ageDays * 10) / 10,
    category: row.category,
    capped: rawTotal > 100,
  };
}

const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const { data: rows, error } = await admin
  .from("complaints")
  .select("id, severity, category, created_at, supporters_count, priority_source")
  .eq("priority_source", "system");

if (error) {
  console.error("Could not read complaints:", error.message);
  process.exit(1);
}

let updated = 0;
for (const row of rows ?? []) {
  const { data: nearby, error: nearbyError } = await admin.rpc("nearby_open_count", {
    p_complaint_id: row.id,
  });
  if (nearbyError) {
    console.error("Could not count nearby reports for one row:", nearbyError.message);
    continue;
  }
  const breakdown = compute(row, Number(nearby ?? 0));
  const { error: updateError } = await admin
    .from("complaints")
    .update({ priority_score: breakdown.total, priority_breakdown: breakdown })
    .eq("id", row.id)
    .eq("priority_source", "system");
  if (updateError) {
    console.error("Could not update one row:", updateError.message);
    continue;
  }
  updated += 1;
}

console.log(`Priority recalculated for ${updated} of ${rows?.length ?? 0} system reports.`);
