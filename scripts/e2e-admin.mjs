#!/usr/bin/env node
/**
 * Admin flow on one [TEST] report: status change, after-photo check, decision.
 * Then the citizen reopens the report to see the before/after slider.
 * Usage: node scripts/e2e-admin.mjs [baseUrl]
 */
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3001";
const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
const reportId = readFileSync("screenshots/test-report-id.txt", "utf8").trim();
mkdirSync("screenshots", { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-angle=swiftshader",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--enable-unsafe-swiftshader",
  ],
});
const errors = [];

async function login(context, account) {
  const page = await context.newPage();
  await page.goto(`${base}/login`, { waitUntil: "domcontentloaded" });
  await page.getByLabel(/email/i).fill(account.email);
  await page.locator("#password").fill(account.password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 30_000 });
  await page.waitForTimeout(1_000);
  return page;
}

function watch(page, label) {
  page.on("pageerror", (error) => errors.push(`${label}: ${String(error.message).slice(0, 160)}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes("WebSocket")) {
      errors.push(`${label}: ${message.text().slice(0, 160)}`);
    }
  });
}

try {
  const adminContext = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const admin = await login(adminContext, accounts.admin);
  watch(admin, "admin");

  await admin.goto(`${base}/admin`, { waitUntil: "domcontentloaded" });
  await admin.waitForTimeout(1_500);
  await admin.screenshot({ path: "screenshots/e2e-admin-dashboard.png" });
  console.log("admin dashboard kpis:", (await admin.locator("article").allTextContents()).slice(0, 4).join(" | ").slice(0, 200));

  await admin.goto(`${base}/admin/complaints`, { waitUntil: "domcontentloaded" });
  await admin.screenshot({ path: "screenshots/e2e-admin-queue.png" });
  console.log("queue rows:", await admin.locator('a[href^="/admin/complaints/"]').count());

  await admin.goto(`${base}/admin/complaints/${reportId}`, { waitUntil: "domcontentloaded" });
  await admin.waitForTimeout(1_500);
  await admin.screenshot({ path: "screenshots/e2e-admin-detail.png" });

  const nextStatus = admin.locator("#next-status");
  if (await nextStatus.count()) {
    await nextStatus.selectOption("under_review");
    await admin.locator("#remarks").fill("[TEST] Moving to review for the automated check");
    await admin.getByRole("button", { name: /update status/i }).click();
    await admin.getByText(/status updated/i).waitFor({ timeout: 25_000 });
    console.log("status changed to under review");
  } else {
    console.log("status form not found");
  }

  const fileInput = admin.locator('input[type="file"]').last();
  await fileInput.setInputFiles("screenshots/test-photo.jpg");
  await admin.waitForTimeout(1_500);
  await admin.getByRole("button", { name: /check with ai/i }).click();
  await admin.getByRole("button", { name: /confirm resolved/i }).waitFor({ timeout: 60_000 });
  await admin.screenshot({ path: "screenshots/e2e-admin-after-photo.png" });
  await admin.getByRole("button", { name: /confirm resolved/i }).click();
  await admin.waitForTimeout(4_000);
  console.log("resolution confirmed");

  // Citizen view: the slider appears only after confirmation.
  const citizenContext = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const citizen = await login(citizenContext, accounts.citizen);
  watch(citizen, "citizen");
  await citizen.goto(`${base}/complaints/${reportId}`, { waitUntil: "domcontentloaded" });
  await citizen.waitForTimeout(2_500);
  const slider = await citizen.getByText(/before and after/i).count();
  console.log("citizen sees before/after:", slider);
  await citizen.screenshot({ path: "screenshots/e2e-citizen-after.png" });

  const bell = citizen.getByRole("button", { name: /notifications/i });
  console.log("bell label:", await bell.getAttribute("aria-label"));

  // The after-photo failure notification is also useful to test manually.
  console.log("errors:", errors.length);
  for (const error of errors.slice(0, 6)) console.log("  ", error);
} catch (error) {
  console.log("ADMIN FLOW FAILED:", error.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
