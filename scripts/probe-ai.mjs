#!/usr/bin/env node
/** One real photo-assist call, to prove the AI path works or to read the failure. */
import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3001";
const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await page.getByLabel(/email/i).fill(accounts.citizen.email);
await page.getByLabel(/password/i).fill(accounts.citizen.password);
await page.getByRole("button", { name: /sign in/i }).click();
await page.waitForURL(/\/dashboard/);
await page.goto(`${base}/report`, { waitUntil: "networkidle" });
await page.locator('input[type="file"]:not([capture])').first().setInputFiles("screenshots/test-photo.jpg");

const suggested = page.getByText(/AI suggested/i);
const message = page.getByText(/AI is unavailable|AI could not|Try again/i);
await Promise.race([
  suggested.first().waitFor({ timeout: 45_000 }).catch(() => null),
  message.first().waitFor({ timeout: 45_000 }).catch(() => null),
]);
console.log("suggested:", await suggested.count());
console.log("failure message:", await message.count());
const statusLine = await page.getByText(/AI (is reading|suggested|is unavailable|could not)/i).allTextContents();
console.log(JSON.stringify(statusLine));
await browser.close();
