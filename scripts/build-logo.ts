/** Écrit les fichiers SVG du logo dans public/brand, le mot « worms » converti en tracés (aucune police requise). */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { ANTENNA_PATH, WORM_PATH } from "../src/components/logo";

const require = createRequire(import.meta.url);
const fontkit = require("fontkit");
const font = fontkit.openSync(path.resolve("node_modules/geist/dist/fonts/geist-sans/Geist-SemiBold.ttf"));
const INK = "#1f1f1c";
const BRAND = INK; // logo neutre : la tête prend la couleur du trait (un fonds règle son accent dans config/fund.json)
const CREAM = "#faf8f2";

function wordPath(text: string, size: number, x0: number, baseline: number): { d: string; width: number } {
  const run = font.layout(text);
  const scale = size / font.unitsPerEm;
  let x = x0;
  let d = "";
  run.glyphs.forEach((g: { path: { scale: (a: number, b: number) => { translate: (x: number, y: number) => { toSVG: () => string } } } }, i: number) => {
    d += g.path.scale(scale, -scale).translate(x, baseline).toSVG();
    x += run.positions[i].xAdvance * scale - size * 0.03;
  });
  return { d, width: x - x0 };
}

const antennas = (ink: string, w: number) => `<path d="${ANTENNA_PATH}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="round"/><circle cx="31.6" cy="4.3" r="2.2" fill="${ink}"/><circle cx="47.2" cy="3.6" r="2.2" fill="${ink}"/>`;
const mark = (ink: string, dot: string, tx = 0, ty = 0) => `<g transform="translate(${tx} ${ty + 2}) scale(0.94)"><path d="${WORM_PATH}" fill="none" stroke="${ink}" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/>${antennas(ink, 2.4)}<circle cx="41" cy="14" r="3.9" fill="${dot}"/></g>`;
const svg = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none">${body}</svg>\n`;

const out = path.resolve("public/brand");
fs.mkdirSync(out, { recursive: true });
const word = wordPath("worms", 34, 56, 35.5);
const W = Math.ceil(56 + word.width + 6);
fs.writeFileSync(path.join(out, "worms-symbol.svg"), svg(48, 48, mark(INK, BRAND)));
fs.writeFileSync(path.join(out, "worms-symbol-mono.svg"), svg(48, 48, mark(INK, INK)));
fs.writeFileSync(path.join(out, "worms-logo.svg"), svg(W, 48, mark(INK, BRAND) + `<path d="${word.d}" fill="${INK}"/>`));
fs.writeFileSync(path.join(out, "worms-logo-mono.svg"), svg(W, 48, mark(INK, INK) + `<path d="${word.d}" fill="${INK}"/>`));
fs.writeFileSync(path.join(out, "worms-logo-inverse.svg"), svg(W, 48, mark(CREAM, CREAM) + `<path d="${word.d}" fill="${CREAM}"/>`));
// Favicon : symbole à antennes sur pastille crème, trait épaissi pour rester lisible en 16 px.
const fav = `<rect width="48" height="48" rx="11" fill="${CREAM}"/><g transform="translate(4.5 6) scale(0.8)"><path d="${WORM_PATH}" fill="none" stroke="${INK}" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round"/>${antennas(INK, 3.6)}<circle cx="41" cy="14" r="4.6" fill="${BRAND}"/></g>`;
fs.writeFileSync(path.join(out, "favicon.svg"), svg(48, 48, fav));
fs.writeFileSync(path.resolve("src/app/icon.svg"), svg(48, 48, fav));
console.log("logo écrit dans public/brand :", fs.readdirSync(out).join(", "));
