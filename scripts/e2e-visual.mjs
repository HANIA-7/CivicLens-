#!/usr/bin/env node
/**
 * Signed-in visual check. Reads the two accounts from .secrets/e2e-accounts.json,
 * never prints a password, and writes screenshots into the ignored screenshots/.
 *
 * Usage: node scripts/e2e-visual.mjs [baseUrl] [paths...]
 */
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const extraPaths = process.argv.slice(3).map((value) => (value.startsWith("/") ? value : `/${value}`));
const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
mkdirSync("screenshots", { recursive: true });

const viewports = [
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "laptop", width: 1366, height: 768 },
];

const browser = await chromium.launch({
  args: [
    "--use-angle=swiftshader",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--enable-unsafe-swiftshader",
  ],
});

let problems = 0;

async function signIn(role) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await context.newPage();
  await page.goto(`${base}/login`, { waitUntil: "domcontentloaded" });
  await page.fill("#email", accounts[role].email);
  await page.fill("#password", accounts[role].password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/(dashboard|admin)/, { timeout: 30_000 });
  await context.storageState({ path: `.auth/${role}.json` });
  await context.close();
}

for (const role of ["citizen", "admin"]) {
  await signIn(role);

  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      storageState: `.auth/${role}.json`,
      geolocation: { latitude: 22.5726, longitude: 88.3639 },
      permissions: ["geolocation"],
    });
    const paths = ["/dashboard", ...extraPaths];
    for (const path of paths) {
      const page = await context.newPage();
      const errors = [];
      const failed = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text().slice(0, 200));
      });
      page.on("pageerror", (error) => errors.push(String(error.message).slice(0, 200)));
      page.on("requestfailed", (request) => failed.push(request.url().slice(0, 140)));
      page.on("response", (response) => {
        if (response.status() >= 400 && !/favicon/.test(response.url())) {
          failed.push(`${response.status()} ${response.url().slice(0, 130)}`);
        }
      });

      try {
        const response = await page.goto(`${base}${path}`, {
          waitUntil: "domcontentloaded",
          timeout: 45_000,
        });
        await page.waitForTimeout(2_500);
        const name = `${role}-${path.replace(/\//g, "_") || "home"}-${viewport.name}.png`;
        await page.screenshot({
          path: `screenshots/${name}`,
          fullPage: true,
          timeout: 60_000,
          animations: "disabled",
        });
        const layout = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          h1: document.querySelector("h1")?.textContent?.trim().slice(0, 70) ?? "",
        }));
        const sideways = layout.scrollWidth > layout.innerWidth + 2;
        if (sideways) problems += 1;
        if (errors.length > 0) problems += 1;
        console.log(
          `${role} ${viewport.name} ${path} status=${response?.status()} sideways=${sideways} h1="${layout.h1}" consoleErrors=${errors.length} failed=${failed.length}`,
        );
        for (const error of errors.slice(0, 3)) console.log(`  console: ${error}`);
        for (const item of failed.slice(0, 3)) console.log(`  net: ${item}`);
      } catch (error) {
        problems += 1;
        console.log(`${role} ${viewport.name} ${path} FAILED: ${error.message}`);
      } finally {
        await page.close();
      }
    }
    await context.close();
  }
}

await browser.close();
console.log(problems === 0 ? "No problems found." : `${problems} problem(s) found.`);
process.exit(problems === 0 ? 0 : 1);
