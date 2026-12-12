#!/usr/bin/env node
/**
 * Visual smoke check at phone and laptop widths.
 * Screenshots go to ./screenshots (git-ignored). Nothing here is committed.
 *
 * Usage: node scripts/visual-check.mjs [baseUrl]
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const pages = ["/", "/login", "/register"];
const viewports = [
  { name: "phone", width: 390, height: 844 },
  { name: "laptop", width: 1366, height: 768 },
];

mkdirSync("screenshots", { recursive: true });

const browser = await chromium.launch();
let problems = 0;

for (const viewport of viewports) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1,
  });
  for (const path of pages) {
    const page = await context.newPage();
    const errors = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text().slice(0, 200));
    });
    page.on("pageerror", (error) => errors.push(String(error.message).slice(0, 200)));

    const url = `${base}${path}`;
    try {
      const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
      await page.waitForTimeout(2_000);
      const name = `${base.includes("localhost") || base.includes("127.0.0.1") ? "local" : "live"}-${path === "/" ? "home" : path.replace(/\//g, "")}-${viewport.name}.png`;
      await page.screenshot({ path: `screenshots/${name}`, fullPage: true, timeout: 60_000 });

      const layout = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        title: document.title,
        h1: document.querySelector("h1")?.textContent?.trim().slice(0, 80) ?? "",
      }));

      const sideways = layout.scrollWidth > layout.innerWidth + 2;
      if (sideways) problems += 1;
      console.log(
        `${viewport.name} ${path} status=${response?.status()} sideways=${sideways} h1="${layout.h1}" errors=${errors.length}`,
      );
      for (const error of errors.slice(0, 3)) console.log(`  console: ${error}`);
    } catch (error) {
      problems += 1;
      console.log(`${viewport.name} ${path} FAILED: ${error.message}`);
    } finally {
      await page.close();
    }
  }
  await context.close();
}

await browser.close();
console.log(problems === 0 ? "No layout or console problems found." : `${problems} problem(s) found.`);
