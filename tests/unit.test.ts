import { describe, expect, it } from "vitest";
import { containsQuote, formatNumber, normalize } from "@/server/ingest/parse";
import { chunkDocument } from "@/server/ingest/chunk";
import { guessCategory, guessPeriod } from "@/server/ingest";
import { tokenize } from "@/server/search/text";
import { embedLocal } from "@/server/search/embed";
import { matchCached } from "@/server/modules/qa";
import { hasFigure } from "@/lib/schemas";
import { makeToken, readToken, hashPassword, checkPassword } from "@/server/auth";

describe("citations", () => {
  it("retrouve un passage malgré les espaces, apostrophes et retours à la ligne", () => {
    const page = "La société dispose d’environ dix mois\nde visibilité hors nouvelle levée.";
    expect(containsQuote(page, "la société dispose d'environ dix mois de visibilité")).toBe(true);
    expect(containsQuote(page, "la société dispose de vingt mois")).toBe(false);
    expect(containsQuote(page, "")).toBe(false);
  });
  it("normalise les espaces insécables des nombres", () => {
    expect(normalize("11 620 000")).toBe("11 620 000");
    expect(formatNumber(11620000)).toBe("11 620 000");
    expect(formatNumber(28.5)).toBe("28,5");
    expect(formatNumber(-5894)).toBe("-5 894");
  });
  it("distingue un chiffre d'une référence réglementaire", () => {
    expect(hasFigure("Lecture Article 9 : activité 8.2, article 2(17) SFDR.")).toBe(false);
    expect(hasFigure("L'ARR est de 11,6 M€.")).toBe(true);
  });
});

describe("découpage et recherche", () => {
  it("répète l'en-tête d'un tableur dans chaque paquet de lignes", () => {
    const rows = ["Indicateur | T1 | T2", ...Array.from({ length: 70 }, (_, i) => `Ligne ${i} | ${i} | ${i * 2}`)];
    const chunks = chunkDocument({ format: "xlsx", pages: [{ page: 1, label: "Feuille", text: rows.join("\n") }] });
    expect(chunks.length).toBe(3);
    expect(chunks.every((c) => c.text.startsWith("Indicateur | T1 | T2"))).toBe(true);
  });
  it("garde une slide entière dans un seul passage", () => {
    expect(chunkDocument({ format: "pdf", pages: [{ page: 4, label: "Page 4", text: "Traction\n18,2 M€ | +92 %" }] })).toHaveLength(1);
  });
  it("rapproche féminins, pluriels et nombres", () => {
    expect(tokenize("la directrice financière")).toEqual(tokenize("le directeur financier"));
    expect(tokenize("11 620 000 euros")).toContain("11620000");
    expect(tokenize("11,6 M€")).toContain("11v6");
  });
  it("produit des vecteurs normés de 512 dimensions", () => {
    const v = embedLocal("Trésorerie disponible en fin de période");
    expect(v).toHaveLength(512);
    expect(Math.abs(Math.sqrt(v.reduce((a, b) => a + b * b, 0)) - 1)).toBeLessThan(1e-3);
  });
  it("reconnaît une question d'exemple reformulée, pas une autre question", () => {
    const list = [{ question: "Quel est l'ARR réellement récurrent d'Oriel à fin septembre 2026 ?" }];
    expect(matchCached(list, "quel est l'ARR réellement récurrent d'Oriel fin septembre 2026")).not.toBeNull();
    expect(matchCached(list, "Qui est le directeur financier ?")).toBeNull();
  });
});

describe("ingestion", () => {
  it("devine la catégorie et le trimestre depuis le nom du fichier", () => {
    expect(guessCategory("Oriel_Deck_Serie_B.pdf")).toBe("deck");
    expect(guessCategory("Reporting_investisseurs_T3_2026.xlsx")).toBe("reporting");
    expect(guessCategory("02_KPI_trimestriels_2024-2026.xlsx")).toBe("finance");
    expect(guessPeriod("Reporting_T3_2026.xlsx")).toBe("2026-T3");
    expect(guessPeriod("report-2025-Q4.pdf")).toBe("2025-T4");
    expect(guessPeriod("Comptes_2025.pdf")).toBeNull();
  });
});


describe("session", () => {
  it("signe et vérifie les jetons, rejette un jeton altéré ou expiré", () => {
    const t = makeToken("usr_1");
    expect(readToken(t)).toBe("usr_1");
    expect(readToken(t.slice(0, -2) + "xx")).toBeNull();
    expect(readToken(makeToken("usr_1", -1))).toBeNull();
    expect(readToken(undefined)).toBeNull();
  });
  it("hache les mots de passe", () => {
    const h = hashPassword("worms-demo");
    expect(checkPassword("worms-demo", h)).toBe(true);
    expect(checkPassword("autre", h)).toBe(false);
  });
});
