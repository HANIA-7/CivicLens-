#!/usr/bin/env node
/**
 * Small helpers for the browser tests. Never prints a secret or a password.
 *   node scripts/test-helpers.mjs other-report   -> writes screenshots/other-report-id.txt
 *   node scripts/test-helpers.mjs list-test      -> lists [TEST] reports and counts
 *   node scripts/test-helpers.mjs cleanup        -> deletes every [TEST] report and image
 */
import path from "node:path";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";
import { createClient } from "@supabase/supabase-js";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, "../.env.local"), quiet: true });

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
await client.connect();

const command = process.argv[2] ?? "list-test";

if (command === "other-report") {
  const citizen = await client.query(
    "select id from public.profiles where email = $1 limit 1",
    [process.env.TEST_CITIZEN_EMAIL ?? ""],
  );
  const accounts = JSON.parse(
    (await import("node:fs")).readFileSync(".secrets/e2e-accounts.json", "utf8"),
  );
  const profile = await client.query("select id from public.profiles where email = $1 limit 1", [
    accounts.citizen.email,
  ]);
  const ownerId = citizen.rows[0]?.id ?? profile.rows[0]?.id;
  const rows = await client.query(
    "select id from public.complaints where user_id <> $1 and status <> 'rejected' order by created_at desc limit 1",
    [ownerId],
  );
  if (rows.rows[0]) {
    writeFileSync("screenshots/other-report-id.txt", rows.rows[0].id);
    console.log(rows.rows[0].id);
  } else {
    console.log("none");
  }
}

if (command === "seed-rejected") {
  const accounts = JSON.parse((await import("node:fs")).readFileSync(".secrets/e2e-accounts.json", "utf8"));
  const owner = await client.query("select id from public.profiles where email = $1 limit 1", [
    accounts.admin.email,
  ]);
  const image = await client.query(
    "select image_path from public.complaints where title like '[TEST]%' limit 1",
  );
  if (!owner.rows[0] || !image.rows[0]) {
    console.log("cannot seed: no admin profile or test image");
  } else {
    const inserted = await client.query(
      `insert into public.complaints
        (user_id, title, description, category, image_path, latitude, longitude, address_text, status)
       values ($1, $2, $3, 'garbage_sanitation', $4, 22.5361, 88.3246, 'Test corner, Kolkata', 'rejected')
       returning id`,
      [
        owner.rows[0].id,
        `[TEST] Rejected report ${Date.now()}`,
        "[TEST] This report is rejected and must stay hidden from other citizens. Removed after the run.",
        image.rows[0].image_path,
      ],
    );
    console.log(inserted.rows[0].id);
  }
}

if (command === "list-test") {
  const rows = await client.query(
    "select id, title, status, image_path from public.complaints where title like '[TEST]%' order by created_at",
  );
  console.log(`${rows.rowCount} [TEST] report(s)`);
  for (const row of rows.rows) console.log(`  ${row.id} ${row.status}`);
}

if (command === "cleanup") {
  const rows = await client.query(
    "select id, image_path from public.complaints where title like '[TEST]%'",
  );
  const storage = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false } },
  );

  for (const row of rows.rows) {
    const paths = [row.image_path];
    const checks = await client.query(
      "select after_image_path from public.resolution_checks where complaint_id = $1",
      [row.id],
    );
    for (const check of checks.rows) paths.push(check.after_image_path);
    if (paths.length > 0) {
      const { error } = await storage.storage.from("complaint-images").remove(paths);
      if (error) console.log(`storage warning: ${error.message}`);
    }
    await client.query("delete from public.complaints where id = $1", [row.id]);
  }

  const leftovers = await client.query(
    "select count(*)::int as n from public.complaints where title like '[TEST]%'",
  );
  console.log(`deleted ${rows.rowCount} [TEST] report(s), ${leftovers.rows[0].n} left`);
}

await client.end();
