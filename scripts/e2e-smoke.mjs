#!/usr/bin/env node
/**
 * Signed-in smoke test for the citizen account on localhost or the live site.
 * Reads accounts from .secrets/e2e-accounts.json and never prints them.
 * Usage: node scripts/e2e-smoke.mjs [baseUrl]
 */
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
const account = accounts.citizen ?? accounts.admin;
const tag = base.includes("127.0.0.1") || base.includes("localhost") ? "local" : "live";

const pages = [
  "/dashboard",
  "/community",
  "/complaints",
  "/report",
  "/map",
  "/analytics",
  "/profile",
  "/settings",
];
const widths = [
  { name: "laptop", width: 1366, height: 768 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "phone", width: 390, height: 844 },
];

mkdirSync("screenshots", { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-angle=swiftshader",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--enable-unsafe-swiftshader",
  ],
});

const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
const page = await context.newPage();
const consoleErrors = [];
const failedRequests = [];
page.on("console", (message) => {
  if (message.type() === "error" && !message.text().includes("WebSocket")) {
    consoleErrors.push(message.text().slice(0, 200));
  }
});
page.on("response", (response) => {
  const status = response.status();
  if (status >= 500) failedRequests.push(`${status} ${response.url()}`);
});
page.on("pageerror", (error) => consoleErrors.push(String(error.message).slice(0, 200)));

try {
  await page.goto(`${base}/login`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1_200);
  await page.waitForFunction(
    () => {
      const button = document.querySelector('button[type="submit"]');
      return Boolean(button) && Object.keys(button ?? {}).some((key) => key.startsWith("__reactProps"));
    },
    { timeout: 20_000 },
  );
  await page.getByLabel(/email/i).fill(account.email);
  await page.getByLabel(/password/i).fill(account.password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 30_000 });
  await page.waitForTimeout(1_500);
  console.log("login ok");
} catch (error) {
  console.log(`LOGIN FAILED: ${error.message}`);
  console.log(`url=${page.url()}`);
  const alert = await page.locator('[role="alert"]').allTextContents().catch(() => []);
  console.log(`alerts=${JSON.stringify(alert)}`);
  await page.screenshot({ path: `screenshots/${tag}-login-failed.png` }).catch(() => {});
  await browser.close();
  process.exit(1);
}

for (const width of widths) {
  await page.setViewportSize({ width: width.width, height: width.height });
  for (const path of pages) {
    const before = consoleErrors.length;
    let status = "?";
    try {
      const response = await page.goto(`${base}${path}`, { waitUntil: "domcontentloaded", timeout: 45_000 });
      status = String(response?.status() ?? "?");
      await page.waitForTimeout(path === "/map" || path === "/dashboard" ? 2_800 : 900);
      const layout = await page.evaluate(() => ({
        sideways: document.documentElement.scrollWidth > window.innerWidth + 2,
        title: document.title,
        hasAnalytics: Array.from(document.querySelectorAll("a, button")).some((el) =>
          /analytics/i.test(el.textContent ?? ""),
        ),
      }));
      await page.screenshot({
        path: `screenshots/e2e-${tag}-${path.replace(/\//g, "") || "home"}-${width.name}.png`,
        fullPage: false,
      });
      console.log(
        `${width.name} ${path} ${status} sideways=${layout.sideways} analyticsLink=${layout.hasAnalytics} newErrors=${consoleErrors.length - before}`,
      );
    } catch (error) {
      console.log(`${width.name} ${path} FAILED: ${error.message}`);
    }
  }
}

// Another citizen's report, from the community list.
try {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(`${base}/community`, { waitUntil: "domcontentloaded" });
  const first = page.locator('a[href^="/complaints/"]').first();
  if ((await first.count()) > 0) {
    const href = await first.getAttribute("href");
    await page.goto(`${base}${href}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1_200);
    console.log(`detail ${href} ok, url=${new URL(page.url()).pathname}`);
    await page.screenshot({ path: `screenshots/e2e-${tag}-detail.png` });
  } else {
    console.log("detail skipped: no reports in the community list");
  }
} catch (error) {
  console.log(`DETAIL FAILED: ${error.message}`);
}

console.log(`consoleErrors=${consoleErrors.length} failedRequests=${failedRequests.length}`);
for (const entry of consoleErrors.slice(0, 8)) console.log(`  console: ${entry}`);
for (const entry of failedRequests.slice(0, 8)) console.log(`  request: ${entry}`);

await browser.close();
