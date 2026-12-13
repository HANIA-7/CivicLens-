#!/usr/bin/env node
/**
 * Clicks a real hotspot cluster on the canvas and checks the popup.
 * Needs a build made with NEXT_PUBLIC_E2E_TEST_HOOKS=1, which exposes the map
 * object to this script only. Production builds do not set that flag.
 * Usage: node scripts/e2e-hotspot.mjs [baseUrl]
 */
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));
let failures = 0;
function check(label, ok, detail = "") {
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` (${detail})` : ""}`);
}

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

try {
  await page.goto(`${base}/login`, { waitUntil: "domcontentloaded" });
  await page.fill("#email", accounts.citizen.email);
  await page.fill("#password", accounts.citizen.password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/dashboard/, { timeout: 30_000 });

  await page.goto(`${base}/map`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(window.__civicLensMap), null, { timeout: 30_000 });
  await page.waitForTimeout(3_000);

  // The map shows hotspots only after the person asks for them.
  await page.getByRole("button", { name: /hotspots/i }).click();
  await page.waitForTimeout(2_000);

  const hotspots = await page.evaluate(async () => {
    const response = await fetch("/api/map/hotspots");
    return (await response.json()).data ?? [];
  });
  check("hotspots loaded", hotspots.length > 0, `${hotspots.length}`);

  if (hotspots.length > 0) {
    // The hotspot circle can sit under a report cluster at its exact centre, so
    // find a pixel of the hotspot ring whose top layer is the hotspot itself.
    const point = await page.evaluate(async (hotspot) => {
      const map = window.__civicLensMap;
      map.jumpTo({ center: [hotspot.longitude, hotspot.latitude], zoom: 14 });
      // Give the renderer a moment; a query before the next frame finds nothing.
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      const pixel = map.project([hotspot.longitude, hotspot.latitude]);
      const layers = ["clusters", "hotspot-circles", "points"].filter((id) => map.getLayer(id));
      const rect = map.getCanvas().getBoundingClientRect();
      const offsets = [
        [0, 0],
        [18, 0],
        [-18, 0],
        [0, 18],
        [0, -18],
        [26, 26],
        [-26, 26],
        [26, -26],
        [-26, -26],
      ];
      for (const [dx, dy] of offsets) {
        const candidate = { x: pixel.x + dx, y: pixel.y + dy };
        const hits = map.queryRenderedFeatures([candidate.x, candidate.y], { layers });
        if (hits[0]?.layer.id === "hotspot-circles") {
          return { x: rect.left + candidate.x, y: rect.top + candidate.y };
        }
      }
      return null;
    }, hotspots[0]);
    check("a clickable hotspot ring pixel was found", Boolean(point));
    await page.waitForTimeout(1_200);

    if (point) await page.mouse.click(point.x, point.y);
    const popup = page.locator(".maplibregl-popup-content").first();
    await popup.waitFor({ timeout: 10_000 }).catch(() => {});
    const text = (await popup.textContent().catch(() => "")) ?? "";
    check("a hotspot popup opens", /Hotspot/i.test(text), text.slice(0, 40));
    const links = await popup.locator("a").count();
    check("the popup links to the reports", links > 0, `${links} link(s)`);
    await page.screenshot({ path: "screenshots/e2e-hotspot-popup.png" });
  }
} catch (error) {
  failures += 1;
  console.log(`FAIL  flow error: ${error.message.slice(0, 200)}`);
  await page.screenshot({ path: "screenshots/e2e-hotspot-failed.png" }).catch(() => {});
} finally {
  await browser.close();
}

console.log(failures === 0 ? "Hotspot check clean." : `${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
