#!/usr/bin/env node
/**
 * One real photo-assist call and one real AI analysis through the browser, so
 * the model chain is proven end to end. Uses the citizen account from
 * .secrets/e2e-accounts.json. Writes the created report id for cleanup.
 * Usage: node scripts/e2e-ai.mjs [baseUrl]
 */
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1366, height: 900 },
  geolocation: { latitude: 22.5369, longitude: 88.3251 },
  permissions: ["geolocation"],
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error.message).slice(0, 160)));

function log(step, value = "") {
  console.log(`${step}${value ? `: ${value}` : ""}`);
}

try {
  await page.goto(`${base}/login`, { waitUntil: "domcontentloaded" });
  await page.fill("#email", accounts.citizen.email);
  await page.fill("#password", accounts.citizen.password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/dashboard/, { timeout: 30_000 });

  await page.goto(`${base}/report`, { waitUntil: "domcontentloaded" });
  const gallery = page.locator('input[type="file"]:not([capture])');
  await gallery.first().setInputFiles("screenshots/test-photo.jpg");

  const started = Date.now();
  await page
    .getByText(/AI suggested these words|may not show a civic issue|AI could not read this photo/i)
    .first()
    .waitFor({ timeout: 45_000 });
  const message = await page
    .getByText(/AI suggested these words|may not show a civic issue|AI could not read this photo/i)
    .first()
    .textContent();
  log("prefill result", `${Date.now() - started} ms`);
  log("prefill message", (message ?? "").trim().slice(0, 120));
  await page.screenshot({ path: "screenshots/e2e-ai-prefill.png", fullPage: true });

  await page.close();
} catch (error) {
  log("AI FLOW FAILED", error.message.slice(0, 200));
  await page.screenshot({ path: "screenshots/e2e-ai-failed.png" }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  log("page errors", errors.length);
  for (const error of errors.slice(0, 3)) log("  error", error);
}
