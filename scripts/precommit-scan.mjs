#!/usr/bin/env node
/**
 * Refuses a commit that contains a test password or a key-shaped value.
 * Reads .secrets/e2e-accounts.json and the staged diff. Never prints a match,
 * only the file names involved.
 * Exit code 0 = clean, 1 = blocked.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

let diff = "";
try {
  diff = execFileSync("git", ["diff", "--cached", "-U0", "--no-color"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
} catch {
  console.log("could not read the staged diff");
  process.exit(1);
}

const needles = [];
if (existsSync(".secrets/e2e-accounts.json")) {
  const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
  for (const account of Object.values(accounts)) {
    if (account?.password) needles.push(String(account.password));
    if (account?.email) needles.push(String(account.email));
  }
}

// Key shapes. The patterns are generic on purpose.
const patterns = [
  /sb_secret_[A-Za-z0-9_-]{4,}/,
  /\bAQ\.[A-Za-z0-9_-]{10,}/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
  /postgres(?:ql)?:\/\/[^\s:@]+:[^\s@]+@/,
  /service_role_key\s*[:=]\s*["'][^"']{10,}/i,
];

const added = diff
  .split("\n")
  .filter((line) => line.startsWith("+") && !line.startsWith("+++"))
  .map((line) => line.slice(1));

const files = new Set();
let currentFile = "unknown";
for (const line of diff.split("\n")) {
  if (line.startsWith("+++ b/")) currentFile = line.slice(6);
  if (!line.startsWith("+") || line.startsWith("+++")) continue;
  const body = line.slice(1);
  const hit =
    needles.some((needle) => needle.length >= 6 && body.includes(needle)) ||
    patterns.some((pattern) => pattern.test(body));
  if (hit) files.add(currentFile);
}

if (files.size > 0) {
  console.log(`BLOCKED: staged content looks secret in ${[...files].join(", ")}`);
  process.exit(1);
}

console.log(`staged content clean (${added.length} added line(s) checked)`);
