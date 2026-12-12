#!/usr/bin/env node
/** Map, notifications, stats pages, a permission check and an oversized photo. */
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3001";
const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
mkdirSync("screenshots", { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-angle=swiftshader",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--enable-unsafe-swiftshader",
  ],
});
const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error.message).slice(0, 160)));
page.on("console", (message) => {
  if (message.type() === "error" && !message.text().includes("WebSocket")) {
    errors.push(message.text().slice(0, 160));
  }
});

await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await page.getByLabel(/email/i).fill(accounts.citizen.email);
await page.getByLabel(/password/i).fill(accounts.citizen.password);
await page.getByRole("button", { name: /sign in/i }).click();
await page.waitForURL(/\/dashboard/);

// Map with real pins and the style switch.
await page.goto(`${base}/map`, { waitUntil: "networkidle" });
await page.waitForTimeout(6_000);
const markers = await page.locator(".maplibregl-marker").count();
console.log("map markers:", markers);
await page.getByRole("button", { name: "Satellite", exact: true }).click().catch(() => {});
await page.waitForTimeout(3_000);
await page.screenshot({ path: "screenshots/e2e-map-satellite.png" });

// Notification bell.
await page.goto(`${base}/dashboard`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: /notifications/i }).click();
await page.waitForTimeout(1_200);
const items = await page.locator('[aria-label="Notifications"] ~ div li').count();
console.log("notification rows:", items);
await page.screenshot({ path: "screenshots/e2e-notifications.png" });

// Analytics page.
await page.goto(`${base}/analytics`, { waitUntil: "networkidle" });
await page.waitForTimeout(2_000);
await page.screenshot({ path: "screenshots/e2e-analytics.png" });

// A citizen must not reach the admin area.
await page.goto(`${base}/admin`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
console.log("citizen /admin ->", new URL(page.url()).pathname + new URL(page.url()).search);

// An enormous photo is refused in the browser with a clear message.
await page.goto(`${base}/report`, { waitUntil: "networkidle" });
const big = Buffer.alloc(6 * 1024 * 1024, 1);
await page
  .locator('input[type="file"]:not([capture])')
  .first()
  .setInputFiles({ name: "huge.jpg", mimeType: "image/jpeg", buffer: big });
await page.waitForTimeout(1_500);
const messages = await page
  .getByText(/too large|not supported|format|2 MB|4 MB/i)
  .allTextContents();
console.log("oversized message:", JSON.stringify(messages.slice(0, 3)));
await page.screenshot({ path: "screenshots/e2e-oversized.png" });

console.log("errors:", errors.length);
for (const error of errors.slice(0, 5)) console.log(" ", error);
await browser.close();
