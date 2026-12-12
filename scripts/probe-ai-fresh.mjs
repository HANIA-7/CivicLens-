#!/usr/bin/env node
/**
 * Proves the photo assist with a fresh temporary user, then deletes that user.
 * The temporary account is created with the secret key and removed at the end.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import dotenv from "dotenv";
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, "../.env.local"), quiet: true });
const base = process.argv[2] ?? "http://127.0.0.1:3001";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});

const email = `civiclens-probe-${randomUUID().slice(0, 8)}@example.com`;
const password = `Probe-${randomUUID().slice(0, 12)}!`;

const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
if (created.error || !created.data.user) {
  console.error("could not create the temporary user");
  process.exit(1);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
let prefill = null;
page.on("response", async (response) => {
  if (response.url().includes("/api/ai/prefill")) {
    prefill = { status: response.status(), body: (await response.text()).slice(0, 400) };
  }
});

try {
  await page.goto(`${base}/login`, { waitUntil: "networkidle" });
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 30_000 });
  await page.goto(`${base}/report`, { waitUntil: "networkidle" });
  await page.locator('input[type="file"]:not([capture])').first().setInputFiles("screenshots/test-photo.jpg");
  await page.getByText(/AI suggested|AI is unavailable|could not read/i).first().waitFor({ timeout: 60_000 }).catch(() => null);
  console.log("prefill response:", JSON.stringify(prefill));
  console.log("suggested text visible:", await page.getByText(/AI suggested/i).count());
} finally {
  await browser.close();
  const removed = await admin.auth.admin.deleteUser(created.data.user.id);
  console.log("temporary user removed:", !removed.error);
}
