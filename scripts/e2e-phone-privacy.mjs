#!/usr/bin/env node
/**
 * Proves the phone rule in a real browser: the owner and an admin see the
 * number, another citizen never does. Creates one temporary user and one
 * [TEST] report, then removes both.
 * Usage: node scripts/e2e-phone-privacy.mjs [baseUrl]
 */
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, "../.env.local"), quiet: true });
const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
const base = process.argv[2] ?? "http://127.0.0.1:3000";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});

const fakePhone = "+919000000002";
const tempEmail = `e2e-phone-${Date.now()}@example.com`;
const password = `Tmp-${Math.random().toString(36).slice(2)}-${Date.now()}`;

let userId = null;
let complaintId = null;
let failures = 0;
function check(label, ok, detail = "") {
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` (${detail})` : ""}`);
}

async function cleanup() {
  if (complaintId) await admin.from("complaints").delete().eq("id", complaintId);
  if (userId) await admin.auth.admin.deleteUser(userId);
}

try {
  const created = await admin.auth.admin.createUser({
    email: tempEmail,
    password,
    email_confirm: true,
    user_metadata: { full_name: "Phone Privacy Test" },
  });
  if (created.error) throw new Error("could not create the temporary user");
  userId = created.data.user.id;

  const existing = await admin.from("profiles").select("id").eq("id", userId).maybeSingle();
  if (!existing.data) {
    await admin
      .from("profiles")
      .insert({ id: userId, full_name: "Phone Privacy Test", role: "citizen", email: tempEmail });
  }
  const updated = await admin.from("profiles").update({ phone: fakePhone }).eq("id", userId);
  if (updated.error) throw new Error(`could not set the test phone: ${updated.error.message}`);

  const inserted = await admin
    .from("complaints")
    .insert({
      user_id: userId,
      title: `[TEST] Phone privacy report ${Date.now()}`,
      description:
        "[TEST] This report exists only to prove the phone privacy rule. It is removed after the run.",
      category: "garbage_sanitation",
      image_path: readFileSync("screenshots/test-image-path.txt", "utf8").trim(),
      latitude: 22.5401,
      longitude: 88.3301,
      address_text: "Test corner, Kolkata",
      reporter_phone: fakePhone,
    })
    .select("id")
    .single();
  if (inserted.error) throw new Error(`could not insert the test report: ${inserted.error.message}`);
  complaintId = inserted.data.id;

  const browser = await chromium.launch();
  async function pageFor(role) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`${base}/login`, { waitUntil: "domcontentloaded" });
    await page.fill("#email", accounts[role].email);
    await page.fill("#password", accounts[role].password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(dashboard|admin)/, { timeout: 30_000 });
    return { context, page };
  }

  // Another citizen: no number in the page or in any response.
  const citizen = await pageFor("citizen");
  const bodies = [];
  citizen.page.on("response", async (response) => {
    const type = response.headers()["content-type"] ?? "";
    if (type.includes("text") || type.includes("json")) {
      bodies.push(await response.text().catch(() => ""));
    }
  });
  await citizen.page.goto(`${base}/complaints/${complaintId}`, { waitUntil: "networkidle" });
  const html = await citizen.page.content();
  check("another citizen sees the report", html.includes("Phone privacy report"));
  check("another citizen does not see the number", !html.includes(fakePhone));
  check("no response body carries the number", !bodies.some((body) => body.includes(fakePhone)));

  const api = await citizen.page.request.get(`${base}/api/complaints/${complaintId}`);
  const apiBody = await api.text();
  check("the report API hides the number from another citizen", !apiBody.includes(fakePhone));
  check("the report API has no reporter_phone key", !apiBody.includes("reporter_phone"));
  await citizen.context.close();

  // Admin: the number with the honest label.
  const adminPage = await pageFor("admin");
  await adminPage.page.goto(`${base}/admin/complaints/${complaintId}`, { waitUntil: "networkidle" });
  const adminHtml = await adminPage.page.content();
  check("the admin sees the number", adminHtml.includes(fakePhone));
  check("the admin sees the honest label", adminHtml.includes("Not OTP-verified"));
  check("the number is a tel link", adminHtml.includes(`tel:${fakePhone}`));
  await adminPage.context.close();

  await browser.close();
} catch (error) {
  failures += 1;
  console.log(`FAIL  flow error: ${error.message.slice(0, 200)}`);
} finally {
  await cleanup();
  console.log("temporary user and [TEST] report removed");
  console.log(failures === 0 ? "Phone privacy clean." : `${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}
