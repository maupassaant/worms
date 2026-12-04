// Images of the README, taken from the running app with Playwright, in English (default language).
//   npm run media                 (server running on WORMS_URL, fresh database: npm run reset)
// Writes docs/images/*.png and docs/images/demo.gif (ffmpeg required for the GIF).
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const base = process.env.WORMS_URL ?? "http://localhost:3000";
const out = "docs/images";
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();

async function signedIn({ theme = "light", scale = 2 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: scale, colorScheme: theme });
  await ctx.addCookies([{ name: "worms_theme", value: theme, url: base }]);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { console.error("page error:", e.message); process.exit(1); });
  await page.goto(`${base}/login`, { waitUntil: "networkidle", timeout: 240000 });
  await page.fill("#email", "associate@worms.demo");
  await page.click("button[type=submit]");
  await page.waitForURL(`${base}/today`, { timeout: 120000 });
  return { ctx, page };
}
const settle = (page) => page.waitForFunction(() => !document.documentElement.hasAttribute("data-i18n-pending"), null, { timeout: 30000 }).then(() => page.waitForTimeout(500));
const go = async (page, p) => { await page.goto(base + p, { waitUntil: "networkidle", timeout: 120000 }); await settle(page); };

/** Opens the first red flag of the deal and its source, as the demo script does. */
async function openSource(page) {
  await page.locator("details.fold > summary").filter({ hasText: /Red flags/ }).first().click();
  await page.waitForTimeout(400);
  await page.locator("details.fold details.fold > summary").first().click();
  await page.waitForTimeout(400);
  await page.locator("details[open] details[open] .src").first().click();
  await page.locator("[data-radix-popper-content-wrapper] button").first().click();
  await page.locator("mark.cite").first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
}

// Still images.
{
  const { ctx, page } = await signedIn();
  await go(page, "/");
  await page.screenshot({ path: `${out}/dealflow.png` });
  await go(page, "/deals/oriel");
  await page.screenshot({ path: `${out}/deal.png` });
  await openSource(page);
  // Headless Chromium draws no PDF preview: the image stops above it, on the verified passage.
  await page.screenshot({ path: `${out}/source.png`, clip: { x: 0, y: 0, width: 1440, height: 640 } });
  await page.keyboard.press("Escape");
  await go(page, "/deals/oriel/memo");
  await page.screenshot({ path: `${out}/memo.png` });
  await ctx.close();
}
{
  const { ctx, page } = await signedIn({ theme: "dark" });
  await go(page, "/deals/oriel");
  await page.screenshot({ path: `${out}/deal-dark.png` });
  await ctx.close();
}

// The GIF: today, dealflow, the deal, a red flag and its verified source.
{
  const { ctx, page } = await signedIn({ scale: 1 });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "worms-gif-"));
  let n = 0;
  const frame = async (hold = 1) => { for (let i = 0; i < hold; i++) await page.screenshot({ path: path.join(dir, `f${String(n++).padStart(3, "0")}.png`) }); };
  await go(page, "/today");
  await frame(4);
  await go(page, "/");
  await frame(5);
  await go(page, "/deals/oriel");
  await frame(5);
  await page.locator("details.fold > summary").filter({ hasText: /Red flags/ }).first().click();
  await page.waitForTimeout(400);
  await frame(4);
  await page.locator("details.fold details.fold > summary").first().click();
  await page.waitForTimeout(400);
  await frame(4);
  await page.locator("details[open] details[open] .src").first().click();
  await page.waitForTimeout(400);
  await frame(3);
  await page.locator("[data-radix-popper-content-wrapper] button").first().click();
  await page.locator("mark.cite").first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  await frame(8);
  await ctx.close();
  // One frame per second of capture, scaled to 1200 px, with a palette fitted to the frames.
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "1.25", "-i", path.join(dir, "f%03d.png"), "-vf", "scale=1200:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none", "-loop", "0", `${out}/demo.gif`]);
  fs.rmSync(dir, { recursive: true, force: true });
}

await browser.close();
for (const f of fs.readdirSync(out)) console.log(`${out}/${f}`, `${Math.round(fs.statSync(path.join(out, f)).size / 1024)} KB`);
