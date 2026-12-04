/**
 * Thème d'un fonds : la couleur de marque d'un mode (clair ou sombre) et ses déclinaisons.
 * Seul `brand` est requis ; les autres valeurs se déduisent par mélange avec le fond du mode.
 * Module pur : le serveur, l'écran et la visite statique l'emploient.
 */
export type BrandColors = { brand: string; brandSolid?: string; brandInk?: string; brandTint?: string; brandLine?: string };
export type FundTheme = { light?: BrandColors; dark?: BrandColors };

export const HEX = /^#[0-9a-fA-F]{6}$/;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c: number[]) => `#${c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("")}`;
/** `a` mélangé à `b`, `t` étant la part de `a` (0 à 1). */
export const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return toHex(x.map((v, i) => v * t + y[i] * (1 - t))); };

/** Fonds de référence des deux modes (src/styles/tokens.css : --bg, --ink). */
const BASE = { light: { bg: "#ffffff", ink: "#1a1a1a" }, dark: { bg: "#151513", ink: "#eceae3" } } as const;

/** Les cinq variables de marque d'un mode, complétées à partir de `brand`. */
export function brandVars(c: BrandColors, mode: "light" | "dark"): Record<string, string> {
  const { bg, ink } = BASE[mode];
  return {
    "--brand": c.brand,
    // L'aplat porte --ink-inverse : du blanc en clair, un quasi-noir en sombre, d'où un aplat éclairci en sombre.
    "--brand-solid": c.brandSolid ?? (mode === "light" ? c.brand : mix(c.brand, ink, 0.6)),
    "--brand-ink": c.brandInk ?? mix(c.brand, ink, 0.7),
    "--brand-tint": c.brandTint ?? mix(c.brand, bg, mode === "light" ? 0.12 : 0.18),
    "--brand-line": c.brandLine ?? mix(c.brand, bg, 0.4),
  };
}

const block = (sel: string, vars: Record<string, string>) => `${sel}{${Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(";")}}`;

/**
 * La feuille qui remplace la marque par défaut. Sans valeurs pour le mode sombre, la couleur du mode
 * clair y est reprise et ses déclinaisons recalculées sur le fond sombre. Les sélecteurs portent sur
 * `html` pour l'emporter sur src/styles/tokens.css quel que soit l'ordre des feuilles. `darkMedia`
 * ajoute le mode sombre par préférence système (la visite statique suit l'appareil par défaut).
 */
export function themeCss(theme: FundTheme | undefined, darkMedia = false): string {
  if (!theme?.light && !theme?.dark) return "";
  let css = "";
  if (theme.light) css += block('html:not([data-theme="dark"])', brandVars(theme.light, "light"));
  const dark = theme.dark ?? (theme.light ? { brand: mix(theme.light.brand, BASE.dark.ink, 0.8) } : undefined);
  if (dark) {
    const vars = brandVars(dark, "dark");
    if (darkMedia) css += `@media (prefers-color-scheme: dark){${block('html:root:not([data-theme="light"])', vars)}}`;
    css += block('html[data-theme="dark"]', vars);
  }
  return css;
}
