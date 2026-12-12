#!/usr/bin/env node
/** Removes test-created usage rows for the two test accounts from today. */
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, "../.env.local"), quiet: true });

const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
const emails = [accounts.citizen.email, accounts.admin.email];

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
await client.connect();

const profiles = await client.query(
  "select id from public.profiles where email = any($1::text[])",
  [emails],
);
const ids = profiles.rows.map((row) => row.id);

const supports = await client.query(
  "delete from public.complaint_supports where user_id = any($1::uuid[]) and created_at >= now() - interval '1 day'",
  [ids],
);
const usage = await client.query(
  "delete from public.ai_requests where user_id = any($1::uuid[]) and created_at >= now() - interval '1 day'",
  [ids],
);
const generatedCheck = await client.query(
  "delete from public.resolution_checks where complaint_id is null",
);

console.log(
  `removed supports=${supports.rowCount} ai_requests=${usage.rowCount} orphan checks=${generatedCheck.rowCount}`,
);

const counts = await client.query(`
  select
    (select count(*) from public.complaint_supports) as supports,
    (select count(*) from public.ai_requests) as ai_requests,
    (select count(*) from public.resolution_checks) as checks,
    (select count(*) from public.complaints) as complaints,
    (select count(*) from public.notifications) as notifications
`);
console.log(JSON.stringify(counts.rows[0]));
await client.end();
