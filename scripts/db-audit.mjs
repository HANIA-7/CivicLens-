#!/usr/bin/env node
/**
 * Read-only database audit. Prints counts, policies, grants and blockers.
 * Never prints a connection string or any secret.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
dotenv.config({ path: path.join(root, ".env.local"), quiet: true });
dotenv.config({ path: path.join(root, ".env"), quiet: true });

const databaseUrl = (process.env.DATABASE_URL ?? "").trim();
if (!databaseUrl) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const client = new pg.Client({
  connectionString: databaseUrl,
  ssl: databaseUrl.includes("localhost") ? undefined : { rejectUnauthorized: false },
});

async function main() {
  await client.connect();

  const tables = await client.query(`
    select table_name from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
    order by table_name
  `);

  console.log("ROW COUNTS");
  for (const { table_name } of tables.rows) {
    const { rows } = await client.query(`select count(*)::int as n from public."${table_name}"`);
    console.log(`  ${table_name.padEnd(24)} ${rows[0].n}`);
  }

  const rls = await client.query(`
    select c.relname, c.relrowsecurity,
      (select count(*)::int from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
    order by c.relname
  `);
  console.log("\nRLS");
  for (const row of rls.rows) {
    console.log(`  ${row.relname.padEnd(24)} rls=${row.relrowsecurity} policies=${row.policies}`);
  }

  const grants = await client.query(`
    select routine_name,
      has_function_privilege('anon', p.oid, 'execute') as anon,
      has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
      has_function_privilege('service_role', p.oid, 'execute') as service_role
    from information_schema.routines r
    join pg_proc p on p.proname = r.routine_name
    join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public'
    where r.routine_schema = 'public'
    group by routine_name, p.oid
    order by routine_name
  `);
  console.log("\nROUTINE PRIVILEGES");
  for (const row of grants.rows) {
    console.log(
      `  ${row.routine_name.padEnd(32)} anon=${row.anon} authenticated=${row.authenticated} service_role=${row.service_role}`,
    );
  }

  const bucket = await client.query(`
    select id, public, file_size_limit, allowed_mime_types
    from storage.buckets where id = 'complaint-images'
  `);
  console.log("\nSTORAGE BUCKET");
  for (const row of bucket.rows) console.log(`  ${JSON.stringify(row)}`);

  const duplicateSupports = await client.query(`
    select count(*)::int as n from (
      select complaint_id, user_id from public.complaint_supports
      group by 1, 2 having count(*) > 1
    ) d
  `);
  const missingHistory = await client.query(`
    select count(*)::int as n from public.complaints c
    where not exists (select 1 from public.complaint_history h where h.complaint_id = c.id)
  `);
  const wrongSupportCounts = await client.query(`
    select count(*)::int as n from public.complaints c
    where c.supporters_count <> (
      select count(*) from public.complaint_supports s where s.complaint_id = c.id
    )
  `);
  console.log("\nCONSISTENCY");
  console.log(`  duplicate supports        ${duplicateSupports.rows[0].n}`);
  console.log(`  complaints without history ${missingHistory.rows[0].n}`);
  console.log(`  wrong supporters_count     ${wrongSupportCounts.rows[0].n}`);

  await client.end();
}

main().catch((error) => {
  console.error(`Audit failed: ${error.message}`);
  process.exit(1);
});
