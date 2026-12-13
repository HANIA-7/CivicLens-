#!/usr/bin/env node
/**
 * Citizen flow: create one [TEST] report with a photo, test Me too on another
 * report and the header search. Writes the new report id to /tmp for cleanup.
 * Usage: node scripts/e2e-report.mjs [baseUrl]
 */
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3001";
const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
const account = accounts.citizen;
mkdirSync("screenshots", { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-angle=swiftshader",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--enable-unsafe-swiftshader",
  ],
});
const context = await browser.newContext({
  viewport: { width: 1366, height: 900 },
  geolocation: { latitude: 22.5362, longitude: 88.3245 },
  permissions: ["geolocation"],
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error.message).slice(0, 200)));
page.on("console", (message) => {
  if (message.type() === "error" && !message.text().includes("WebSocket")) {
    errors.push(message.text().slice(0, 200));
  }
});

function log(step, value = "") {
  console.log(`${step}${value ? `: ${value}` : ""}`);
}

try {
  await page.goto(`${base}/login`, { waitUntil: "networkidle" });
  await page.getByLabel(/email/i).fill(account.email);
  await page.locator("#password").fill(account.password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 30_000 });
  log("login ok");

  await page.goto(`${base}/report`, { waitUntil: "networkidle" });
  const camera = page.locator('input[type="file"][capture]');
  const gallery = page.locator('input[type="file"]:not([capture])');
  log("camera input", await camera.count());
  log("gallery input", await gallery.count());
  log("gallery capture attribute", await gallery.first().getAttribute("capture"));

  await gallery.first().setInputFiles("screenshots/test-photo.jpg");
  await page.waitForTimeout(1_500);
  await page.screenshot({ path: "screenshots/e2e-report-photo.png" });
  const notice = await page.getByText(/will be visible to other signed-in/i).count();
  log("visibility notice", notice);

  await page.getByRole("button", { name: /next: details/i }).click({ timeout: 20_000 });
  await page.waitForTimeout(800);
  const title = `[TEST] Streetlight dark near test corner ${Date.now()}`;
  await page.getByLabel(/^title/i).fill(title);
  await page
    .getByLabel(/^description/i)
    .fill(
      "[TEST] The streetlight beside the test corner has been dark for three nights. Automated test report, removed after the run.",
    );
  const category = page.locator("#category");
  if (await category.count()) await category.selectOption("streetlights");

  // A report needs a phone number on the profile. Fill it when the wizard asks.
  const phone = page.locator("#phone");
  if (await phone.count()) {
    await phone.fill("9000000001");
    log("phone entered");
  }

  await page.screenshot({ path: "screenshots/e2e-report-details.png" });
  await page.getByRole("button", { name: /next: place/i }).click();
  await page.waitForTimeout(600);

  await page.getByRole("button", { name: /use my current location/i }).click();
  await page.waitForTimeout(3_500);
  await page.getByRole("button", { name: /submit/i }).click({ timeout: 30_000 });
  await page.getByText(/report saved/i).waitFor({ timeout: 30_000 });
  log("report saved");

  await page.getByRole("button", { name: /open the report/i }).click();
  await page.waitForURL(/\/complaints\/[0-9a-f-]{36}/, { timeout: 20_000 });
  const id = page.url().split("/complaints/")[1];
  writeFileSync("screenshots/test-report-id.txt", id);
  log("report id", id);
  await page.waitForTimeout(1_500);
  await page.screenshot({ path: "screenshots/e2e-report-detail-owner.png" });

  // Me too on somebody else's report.
  await page.goto(`${base}/community`, { waitUntil: "networkidle" });
  // Use a report that belongs to somebody else, so Me too is allowed.
  const otherId = readFileSync("screenshots/other-report-id.txt", "utf8").trim();
  const other = otherId ? `/complaints/${otherId}` : null;
  if (other) {
    await page.goto(`${base}${other}`, { waitUntil: "networkidle" });
    const button = page.getByRole("button", { name: /me too/i }).first();
    const before = await page.getByText(/person says|people say/).first().textContent();
    await button.click();
    await page.getByRole("button", { name: /you said me too/i }).first().waitFor({ timeout: 20_000 });
    const after = await page.getByText(/person says|people say/).first().textContent();
    log("me too before", before?.trim());
    log("me too after", after?.trim());
    await page.screenshot({ path: "screenshots/e2e-community-detail.png" });

    // Remove it again, so no test support rows remain.
    await page.getByRole("button", { name: /you said me too/i }).first().click();
    await page.getByRole("button", { name: /me too/i }).first().waitFor({ timeout: 20_000 });
    log("me too removed");
  } else {
    log("me too skipped; no other report");
  }

  // Header search opens the community page with the query.
  const search = page.getByRole("searchbox", { name: /search issues/i });
  await search.fill("garbage");
  await search.press("Enter");
  await page.waitForURL(/\/community\?q=garbage/, { timeout: 15_000 });
  log("header search", page.url().replace(base, ""));

  log("console errors", errors.length);
  for (const error of errors.slice(0, 5)) log("  error", error);
} catch (error) {
  log("FLOW FAILED", error.message);
  await page.screenshot({ path: "screenshots/e2e-report-failed.png" }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
