#!/usr/bin/env node
/**
 * Applies SQL files in supabase/migrations in order.
 * Tracks applied files in public._civiclens_migrations.
 * Loads DATABASE_URL from .env.local at runtime and never prints values.
 */
import { readdir, readFile } from "node:fs/promises";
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
  console.error("DATABASE_URL is not set. Generate supabase/all_migrations.sql and run it in the Supabase SQL Editor.");
  process.exit(1);
}

const migrationsDir = path.join(root, "supabase", "migrations");

async function main() {
  const client = new pg.Client({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes("localhost") ? undefined : { rejectUnauthorized: false },
    // The transaction pooler needs simple statements for multi-statement files.
    statement_timeout: 120_000,
  });

  await client.connect();
  console.log("Connected to the database.");

  await client.query(`
    create table if not exists public._civiclens_migrations (
      filename text primary key,
      applied_at timestamptz not null default now()
    );
  `);

  const files = (await readdir(migrationsDir)).filter((name) => name.endsWith(".sql")).sort();
  const applied = await client.query("select filename from public._civiclens_migrations");
  const appliedSet = new Set(applied.rows.map((row) => row.filename));

  for (const file of files) {
    if (appliedSet.has(file)) {
      console.log(`skip  ${file}`);
      continue;
    }
    const sql = await readFile(path.join(migrationsDir, file), "utf8");
    process.stdout.write(`apply ${file} ... `);
    try {
      await client.query(sql);
      await client.query("insert into public._civiclens_migrations (filename) values ($1)", [file]);
      console.log("ok");
    } catch (error) {
      console.log("failed");
      console.error(`Migration ${file} failed: ${error.message}`);
      await client.end();
      process.exit(1);
    }
  }

  const tables = await client.query(`
    select table_name from information_schema.tables
    where table_schema = 'public'
      and table_name in ('profiles','complaints','ai_analyses','complaint_history','notifications','duplicate_matches')
    order by table_name;
  `);
  console.log(`Tables present: ${tables.rows.map((row) => row.table_name).join(", ")}`);
  await client.end();
  console.log("Migrations complete.");
}

main().catch((error) => {
  console.error(`Migration run failed: ${error.message}`);
  process.exit(1);
});
