// Captures d'écran pour l'auto-revue visuelle : node scripts/shots.mjs <dossier> [chemins…]
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const out = process.argv[2] ?? "screenshots";
const paths = process.argv.slice(3);
const base = process.env.WORMS_URL ?? "http://localhost:3000";
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light" });
if (process.env.THEME === "dark") await ctx.addCookies([{ name: "worms_theme", value: "dark", url: base }]);
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console.error", m.text().slice(0, 300)));
await page.goto(base + "/login", { waitUntil: "networkidle", timeout: 180000 });
if (paths.includes("/login")) await page.screenshot({ path: `${out}/login.png` });
const role = process.env.ROLE ?? "associate";
await page.fill("#email", `${role}@worms.demo`);
await page.click("button[type=submit]");
await page.waitForURL(base + "/today", { timeout: 180000 });
for (const p of paths.filter((x) => x !== "/login")) {
  await page.goto(base + p, { waitUntil: "networkidle", timeout: 180000 });
  await page.waitForTimeout(350);
  const name = (p === "/" ? "pipeline" : p.replace(/^\//, "").replace(/[\/?=&]/g, "_")) + (process.env.THEME === "dark" ? "-dark" : "");
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: process.env.FULL !== "0" });
  console.log("ok", p);
}
await browser.close();
