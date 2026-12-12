#!/usr/bin/env node
/** Remaining permission, priority, hotspot and geolocation checks. */
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3001";
const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
const rejectedId = readFileSync("screenshots/rejected-report-id.txt", "utf8").trim();
const testId = readFileSync("screenshots/test-report-id.txt", "utf8").trim();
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
  page.on("pageerror", (error) => errors.push(String(error.message).slice(0, 160)));
  await page.goto(`${base}/login`, { waitUntil: "networkidle" });
  await page.getByLabel(/email/i).fill(account.email);
  await page.getByLabel(/password/i).fill(account.password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/dashboard/);
  return page;
}

// Admin: reads the rejected report, opens analytics, overrides priority.
const adminContext = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const admin = await login(adminContext, accounts.admin);

const adminRejected = await admin.goto(`${base}/complaints/${rejectedId}`, { waitUntil: "domcontentloaded" });
console.log("admin rejected report status:", adminRejected?.status());
await admin.screenshot({ path: "screenshots/e2e-rejected-admin.png" });

await admin.goto(`${base}/admin/analytics`, { waitUntil: "networkidle" });
await admin.waitForTimeout(2_500);
await admin.screenshot({ path: "screenshots/e2e-admin-analytics.png" });
console.log("admin analytics charts:", await admin.locator(".recharts-surface").count());

await admin.goto(`${base}/admin/complaints/${testId}`, { waitUntil: "networkidle" });
await admin.waitForTimeout(1_000);
const priorityInput = admin.locator("#admin-priority");
if (await priorityInput.count()) {
  await priorityInput.fill("77");
  const save = admin.getByRole("button", { name: /save priority|override|update priority/i }).first();
  if (await save.count()) {
    await save.click();
    await admin.waitForTimeout(2_500);
    console.log("priority override message:", (await admin.getByText(/priority updated|saved/i).allTextContents()).join(" ").slice(0, 80));
  } else {
    console.log("priority save button not found");
  }
}

// Citizen: rejected report looks missing, hotspot popup works, geolocation denial is handled.
const citizenContext = await browser.newContext({
  viewport: { width: 1366, height: 900 },
  geolocation: { latitude: 22.5362, longitude: 88.3245 },
});
const citizen = await login(citizenContext, accounts.citizen);
const citizenRejected = await citizen.goto(`${base}/complaints/${rejectedId}`, { waitUntil: "domcontentloaded" });
console.log("citizen rejected report status:", citizenRejected?.status());
console.log("citizen sees not found:", await citizen.getByText(/not found|could not be found/i).count());
await citizen.screenshot({ path: "screenshots/e2e-rejected-citizen.png" });

await citizen.goto(`${base}/map`, { waitUntil: "networkidle" });
await citizen.waitForTimeout(6_000);
const canvas = citizen.locator(".maplibregl-canvas");
const box = await canvas.boundingBox();
if (box) {
  await citizen.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await citizen.waitForTimeout(1_500);
}
console.log("popup text:", (await citizen.locator(".maplibregl-popup-content").allTextContents()).join(" | ").slice(0, 200));
await citizen.screenshot({ path: "screenshots/e2e-map-popup.png" });

// A fresh context with geolocation denied.
const deniedContext = await browser.newContext({ viewport: { width: 1200, height: 800 } });
const denied = await login(deniedContext, accounts.citizen);
await denied.goto(`${base}/map`, { waitUntil: "networkidle" });
await denied.waitForTimeout(1_500);
await denied.getByRole("button", { name: /locate me/i }).click();
await denied.waitForTimeout(2_500);
console.log("locate notice:", (await denied.getByText(/location|denied|allow/i).allTextContents()).join(" | ").slice(0, 160));

console.log("errors:", errors.length);
for (const error of errors.slice(0, 5)) console.log(" ", error);
await browser.close();
