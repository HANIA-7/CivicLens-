#!/usr/bin/env node
/** Creates a small real JPEG for upload tests. Stored in the ignored screenshots folder. */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

mkdirSync("screenshots", { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
await page.setContent(`
  <div style="width:640px;height:480px;background:linear-gradient(160deg,#c9f2d8,#eaf1ff);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:sans-serif;color:#172b55">
    <div style="font-size:44px;font-weight:700">TEST PHOTO</div>
    <div style="font-size:20px;margin-top:8px">Streetlight near the test corner</div>
  </div>
`);
await page.screenshot({ path: "screenshots/test-photo.jpg", type: "jpeg", quality: 82 });
await browser.close();
console.log("wrote screenshots/test-photo.jpg");
