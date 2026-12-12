#!/usr/bin/env node
/**
 * Read-only check that the database has every object the app needs.
 * Prints status only; never prints an environment value.
 *
 * Usage: npm run check:db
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

const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

let failures = 0;

async function check(label, promise) {
  const { error } = await promise;
  if (error) {
    failures += 1;
    console.log(`MISSING  ${label} (${error.code ?? "error"}: ${error.message})`);
  } else {
    console.log(`OK       ${label}`);
  }
}

await check(
  "complaints columns (supporters_count, severity_rank)",
  admin.from("complaints").select("id, supporters_count, severity_rank").limit(1),
);
await check("complaint_supports table", admin.from("complaint_supports").select("id").limit(1));
await check("resolution_checks table", admin.from("resolution_checks").select("id").limit(1));
await check("ai_requests table", admin.from("ai_requests").select("id").limit(1));
await check("rpc public_complaint_stats()", admin.rpc("public_complaint_stats"));
await check("rpc complaint_stats(30)", admin.rpc("complaint_stats", { p_days: 30 }));
await check("rpc nearby_open_count()", admin.rpc("nearby_open_count", { p_complaint_id: crypto.randomUUID() }));
await check(
  "rpc civic_hotspots() with complaint_ids",
  admin.rpc("civic_hotspots", { p_min_reports: 3, p_radius_m: 300, p_days: 90 }),
);

console.log(
  failures === 0
    ? "Database is ready."
    : `${failures} object(s) are missing. Run supabase/all_migrations.sql in the Supabase SQL Editor.`,
);
process.exit(failures === 0 ? 0 : 1);
