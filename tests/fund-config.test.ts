import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { brandVars, mix, themeCss } from "@/lib/fund-theme";
import { demoVehicle, fundConfig, fundLogoFile, resetFundConfig } from "@/server/fund-config";

const write = (obj: unknown) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "worms-fund-"));
  const file = path.join(dir, "fund.json");
  fs.writeFileSync(file, JSON.stringify(obj));
  return file;
};
const minimal = { name: "Test Fund", vehicles: [] };

afterEach(() => {
  delete process.env.WORMS_FUND_CONFIG;
  resetFundConfig();
});

describe("configuration du fonds", () => {
  it("le fichier du dépôt est valide et neutre", () => {
    const c = fundConfig();
    expect(c.name).toBe("Example Capital");
    expect(c.theme).toBeUndefined();
    expect(c.vehicles.map((v) => v.key)).toEqual(["impact-1", "growth-1"]);
    expect(demoVehicle()).toBe("impact-1");
  });

  it("l'exemple Acme Ventures est valide, avec son logo", () => {
    process.env.WORMS_FUND_CONFIG = "config/examples/acme-ventures.json";
    expect(fundConfig().name).toBe("Acme Ventures");
    expect(fundLogoFile()).toMatch(/acme-ventures-logo\.svg$/);
    expect(demoVehicle()).toBe("acme-ii");
  });

  it("la langue par défaut est l'anglais", () => {
    process.env.WORMS_FUND_CONFIG = write(minimal);
    expect(fundConfig().locale).toBe("en");
  });

  it("refuse une couleur mal écrite en nommant le champ", () => {
    process.env.WORMS_FUND_CONFIG = write({ ...minimal, theme: { light: { brand: "red" } } });
    expect(() => fundConfig()).toThrow(/theme\.light\.brand/);
  });

  it("refuse un champ inconnu et une clé de véhicule en double", () => {
    process.env.WORMS_FUND_CONFIG = write({ ...minimal, colour: "#000000" });
    expect(() => fundConfig()).toThrow(/invalid/);
    resetFundConfig();
    const v = { key: "a", name: "Fund A", vintage: 2026, currency: "EUR", status: "actif", committedM: 10, period: "", thesis: { stages: [], ticketMin: null, ticketMax: null, geographies: [], sectors: [] }, thesisPublished: false };
    process.env.WORMS_FUND_CONFIG = write({ ...minimal, vehicles: [v, v] });
    expect(() => fundConfig()).toThrow(/used twice/);
  });
});

describe("thème du fonds", () => {
  it("mélange deux couleurs", () => {
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mix("#0f766e", "#ffffff", 1)).toBe("#0f766e");
  });
  it("déduit les cinq variables d'une seule couleur", () => {
    const v = brandVars({ brand: "#0f766e" }, "light");
    expect(Object.keys(v)).toEqual(["--brand", "--brand-solid", "--brand-ink", "--brand-tint", "--brand-line"]);
    expect(v["--brand-solid"]).toBe("#0f766e");
  });
  it("sans thème, rien ne remplace l'accent neutre ; sans sombre, le clair est repris", () => {
    expect(themeCss(undefined)).toBe("");
    const css = themeCss({ light: { brand: "#0f766e" } });
    expect(css).toContain('html:not([data-theme="dark"]){--brand:#0f766e');
    expect(css).toContain('html[data-theme="dark"]{--brand:');
  });
});
