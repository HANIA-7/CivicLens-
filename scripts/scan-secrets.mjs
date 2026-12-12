#!/usr/bin/env node
/**
 * Blocks a commit when staged content contains a key-like string or one of the
 * test account values. It never prints the match, only the file name.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";

const patterns = [
  /sb_secret_[A-Za-z0-9]/,
  /AQ\.[A-Za-z0-9]/,
  /eyJ[A-Za-z0-9_-]{20,}/,
  /postgres(ql)?:\/\/[^\s:]+:[^\s@]+@/,
  /SUPABASE_SECRET_KEY\s*=\s*\S+/,
];

const forbidden = [];
if (existsSync(".secrets/e2e-accounts.json")) {
  const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
  for (const account of Object.values(accounts)) {
    if (account?.email) forbidden.push(account.email);
    if (account?.password) forbidden.push(account.password);
  }
}

const staged = execFileSync("git", ["diff", "--cached", "--name-only"], { encoding: "utf8" })
  .split("\n")
  .filter(Boolean);

const offenders = new Set();

for (const file of staged) {
  if (file.startsWith(".secrets/") || file === ".env.local") {
    offenders.add(file);
    continue;
  }
  let content = "";
  try {
    content = execFileSync("git", ["show", `:${file}`], { encoding: "utf8", maxBuffer: 20_000_000 });
  } catch {
    continue;
  }
  if (patterns.some((pattern) => pattern.test(content))) offenders.add(file);
  if (forbidden.some((value) => value && content.includes(value))) offenders.add(file);
}

if (offenders.size > 0) {
  console.error("Commit blocked. These staged files contain a secret-like value:");
  for (const file of offenders) console.error(`  ${file}`);
  process.exit(1);
}

console.log(`Secret scan clean (${staged.length} staged files).`);
