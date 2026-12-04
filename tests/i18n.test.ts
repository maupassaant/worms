/** Langue : le dictionnaire anglais couvre chaque texte d'interface, et le traducteur ne touche pas au contenu. */
import { describe, expect, it } from "vitest";
import en from "@/i18n/en.json";
import enDemo from "@/i18n/en-demo.json";
import oriel from "../demo/cache/oriel.json";
import { localizeFormats, makeTranslator, normalizeKey } from "@/lib/i18n";

const t = makeTranslator(en as Record<string, string>);

describe("traducteur", () => {
  it("traduit un libellé, un motif à trous et ses trous connus", () => {
    expect(t.text("Aujourd'hui")).toBe("Today");
    expect(t.text("  Portefeuille ")).toBe("  Portfolio ");
    expect(t.text("Dossier en phase 1, suivi par Camille Roy")).toBe("Deal in phase 1, handled by Camille Roy");
    expect(t.text("Parcours : Deck reçu 9 j, Phase 1 6 j")).toBe("Path: Deck received 9 d, Phase 1 6 d");
    expect(t.text("3 pièces jointes")).toBe("3 attachments");
    expect(t.text("1 pièce jointe")).toBe("1 attachment");
  });
  it("garde les séparateurs et traduit chaque morceau", () => {
    expect(t.text("Aujourd'hui · Worms")).toBe("Today · Worms");
    expect(t.text("· dans 6 jours")).toBe("· in 6 days");
    expect(t.text("Vérifié : 5")).toBe("Verified: 5");
  });
  it("réécrit dates et nombres à l'anglaise", () => {
    expect(localizeFormats("12 nov. 2026")).toBe("Nov 12, 2026");
    expect(localizeFormats("lundi 25 novembre")).toBe("Monday, November 25");
    expect(localizeFormats("11,6 M€")).toBe("11.6 M€");
    expect(localizeFormats("1 234 k€")).toBe("1,234 k€");
  });
  it("laisse le contenu tel quel : un motif court n'attrape pas une phrase", () => {
    for (const s of ["le marché de la construction", "Prêt de 6 M€ accordé pour la deuxième ligne de tri", "Effectif moyen : 84", "Oriel Carbon"]) expect(t.text(s)).toBe(s);
  });
  it("résiste à un long passage sans motif applicable", () => {
    const long = "Les crédits vendus ne sont pas des émissions évitées. ".repeat(60);
    expect(t.text(long)).toBe(long);
  });
  it("chaque traduction garde les trous de sa clé, et aucune n'est vide", () => {
    for (const [k, v] of Object.entries(en as Record<string, string>)) {
      expect(v.trim().length, k).toBeGreaterThan(0);
      const holes = (s: string) => new Set(s.match(/\{\d+\}/g) ?? []);
      for (const h of holes(v)) expect(holes(normalizeKey(k)).has(h), `${k} → ${v}`).toBe(true);
    }
  });
});

describe("analyses du jeu d'exemple", () => {
  const all = makeTranslator({ ...(enDemo as Record<string, string>), ...(en as Record<string, string>) });
  it("traduit ce que Worms a écrit, pas les passages cités", () => {
    const v = oriel.variants[oriel.variants.length - 1].screening;
    expect(all.text(v.one_liner)).not.toBe(v.one_liner);
    for (const f of v.red_flags) expect(all.text(f.title), f.title).not.toBe(f.title);
    const quotes = v.red_flags.flatMap((f) => f.sources.map((x) => x.quote)).filter((q) => !(q in (enDemo as Record<string, string>)) && !(q in (en as Record<string, string>)));
    expect(quotes.length).toBeGreaterThan(0);
    for (const q of quotes) expect(all.text(q)).toBe(localizeFormats(q));
  });
});


describe("exports en anglais", () => {
  it("le mémo sort traduit, ses passages cités restent tels quels", async () => {
    const { memoDocx } = await import("@/server/modules/exports");
    const { translator } = await import("@/server/i18n");
    const JSZip = (await import("jszip")).default;
    const v = oriel.variants[oriel.variants.length - 1];
    const memo = { sections: v.memo.sections.map((s) => ({ key: s.key, blocks: s.blocks.map((b) => ({ ...b, sources: b.sources.map((x) => ({ ...x, documentId: x.docKey, docName: x.docKey, verified: true })) })) })), overrides: {} };
    const buf = await memoDocx({ name: "Oriel Carbon", roundName: "Série B" }, memo as never, 2, { userName: "Hélène Vasseur", at: "2026-11-20T10:00:00Z" }, translator("en"));
    const xml = await (await JSZip.loadAsync(buf)).file("word/document.xml")!.async("string");
    expect(xml).toContain("investment committee memo");
    expect(xml).toContain("Approved for export by Hélène Vasseur on November 20, 2026");
    expect(xml).toContain("Risks and mitigations");
    expect(xml).not.toContain("Risques et parades");
    const quote = v.memo.sections[0].blocks[0].sources[0].quote.replace(/'/g, "&apos;").replace(/"/g, "&quot;");
    expect(xml).toContain(quote);
  });
});
