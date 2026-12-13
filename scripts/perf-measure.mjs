#!/usr/bin/env node
/**
 * Throttled page timings: CPU 4x slower and Slow 4G at 390x844.
 * Reads the accounts from .secrets/e2e-accounts.json and never prints them.
 * Usage: node scripts/perf-measure.mjs [baseUrl] [label]
 */
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const label = process.argv[3] ?? "run";
const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
mkdirSync("screenshots", { recursive: true });

let reportId = "";
if (existsSync("screenshots/test-report-id.txt")) {
  reportId = readFileSync("screenshots/test-report-id.txt", "utf8").trim();
}

const browser = await chromium.launch();
const results = [];

async function newPage(role) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  // Sign in at full speed, then throttle every measured page.
  await page.goto(`${base}/login`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.fill("#email", accounts[role].email);
  await page.fill("#password", accounts[role].password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/(dashboard|admin)/, { timeout: 60_000 });

  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 400,
    downloadThroughput: (400 * 1024) / 8,
    uploadThroughput: (400 * 1024) / 8,
    connectionType: "cellular3g",
  });

  await page.addInitScript(() => {
    window.__lcp = 0;
    new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const last = entries[entries.length - 1];
      if (last) window.__lcp = last.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });

  return { context, page, cdp };
}

async function measure(page, path, name) {
  const started = Date.now();
  await page.goto(`${base}${path}`, { waitUntil: "load", timeout: 90_000 });
  await page.waitForTimeout(2_500);
  const timing = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const paint = performance.getEntriesByName("first-contentful-paint")[0];
    return {
      ttfb: nav ? Math.round(nav.responseStart - nav.requestStart) : null,
      response: nav ? Math.round(nav.responseStart) : null,
      fcp: paint ? Math.round(paint.startTime) : null,
      lcp: Math.round(window.__lcp ?? 0),
      shift: 0,
      serverHeader: null,
    };
  });
  results.push({
    name,
    path,
    wallMs: Date.now() - started,
    ...timing,
  });
  console.log(
    `${name.padEnd(22)} ttfb=${String(timing.ttfb).padStart(5)} ms  fcp=${String(timing.fcp).padStart(5)}  lcp=${String(timing.lcp).padStart(5)}`,
  );
}

const citizen = await newPage("citizen");
for (const [name, path] of [
  ["home", "/"],
  ["login", "/login"],
  ["dashboard", "/dashboard"],
  ["community", "/community"],
  ["report detail", reportId ? `/complaints/${reportId}` : "/complaints"],
  ["map", "/map"],
]) {
  await measure(citizen.page, path, name);
}
await citizen.context.close();

const admin = await newPage("admin");
await measure(admin.page, "/admin", "admin home");
await admin.context.close();

await browser.close();

writeFileSync(`screenshots/perf-${label}.json`, JSON.stringify(results, null, 2));
console.log(`wrote screenshots/perf-${label}.json`);
