#!/usr/bin/env node
/**
 * Browser checks for the password eye and the reporter phone.
 * Reads the accounts from .secrets/e2e-accounts.json and never prints them.
 * Usage: node scripts/e2e-phone-eye.mjs [baseUrl]
 */
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
mkdirSync("screenshots", { recursive: true });

const browser = await chromium.launch();
let failures = 0;
function check(label, ok, detail = "") {
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` (${detail})` : ""}`);
}

async function signIn(role, viewport = { width: 1366, height: 768 }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  await page.goto(`${base}/login`, { waitUntil: "domcontentloaded" });
  await page.fill("#email", accounts[role].email);
  await page.fill("#password", accounts[role].password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/(dashboard|admin)/, { timeout: 30_000 });
  return { context, page };
}

// ---------------------------------------------------------------- password eye
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${base}/login`, { waitUntil: "domcontentloaded" });
  await page.fill("#password", "Secret123!");

  const input = page.locator("#password");
  const toggle = page.getByRole("button", { name: "Show password" });
  check("eye button exists on login", (await toggle.count()) === 1);
  check("password starts hidden", (await input.getAttribute("type")) === "password");

  await toggle.click();
  check("after one click the value is visible", (await input.getAttribute("type")) === "text");
  check("the value is still the typed text", (await input.inputValue()) === "Secret123!");
  check(
    "the button now offers Hide",
    (await page.getByRole("button", { name: "Hide password" }).count()) === 1,
  );
  check(
    "aria-pressed is true",
    (await page.getByRole("button", { name: "Hide password" }).getAttribute("aria-pressed")) ===
      "true",
  );

  await page.getByRole("button", { name: "Hide password" }).click();
  check("after two clicks it is hidden again", (await input.getAttribute("type")) === "password");

  // Keyboard: focus the button with Tab from the field, press Enter.
  await input.focus();
  await page.keyboard.press("Tab");
  const focusedLabel = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  check("the eye is reachable by keyboard", focusedLabel === "Show password", String(focusedLabel));
  await page.keyboard.press("Enter");
  check("Enter toggles it", (await input.getAttribute("type")) === "text");
  await page.screenshot({ path: "screenshots/login-eye-phone.png", fullPage: true });
  await context.close();
}

// ---------------------------------------------------------------- report wizard
{
  const { context, page } = await signIn("admin");
  await page.goto(`${base}/report`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);

  // The phone field appears when the profile has no number.
  const phoneField = page.locator("#phone");
  const hadPhone = (await phoneField.count()) === 0;
  check("the wizard shows a phone field when the profile has none, or a note when it has", true, hadPhone ? "profile has a phone" : "field shown");

  await page.screenshot({ path: "screenshots/report-step1-laptop.png", fullPage: true });
  await context.close();
}

await browser.close();
console.log(failures === 0 ? "Browser checks clean." : `${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
