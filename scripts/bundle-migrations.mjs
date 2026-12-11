#!/usr/bin/env node
/** Concatenates every migration, for manual paste into the Supabase SQL Editor. */
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const dir = path.join(root, "supabase", "migrations");

const files = (await readdir(dir)).filter((name) => name.endsWith(".sql")).sort();
let output = "-- CivicLens: all migrations in order. Run once in the Supabase SQL Editor.\n\n";
for (const file of files) {
  const sql = await readFile(path.join(dir, file), "utf8");
  output += `-- ===== ${file} =====\n${sql}\n\n`;
}
await writeFile(path.join(root, "supabase", "all_migrations.sql"), output, "utf8");
console.log(`Wrote supabase/all_migrations.sql (${files.length} file(s)).`);
