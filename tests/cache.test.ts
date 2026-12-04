/**
 * Le cache du mode démo est versionné dans Git : ce test garantit qu'il reste fidèle
 * aux fichiers de démonstration. Chaque citation doit exister mot pour mot dans la page citée.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { demoCompanies } from "@/server/demo/cache";
import { containsQuote, parseDocument } from "@/server/ingest/parse";
import { hasFigure } from "@/lib/schemas";
import type { CachedSource } from "@/lib/demo-types";

const companies = demoCompanies();

describe("cache du mode démo", () => {
  it("contient au moins un jeu d'exemple", () => expect(companies.length).toBeGreaterThan(0));

  for (const c of companies) {
    describe(c.name, () => {
      const pages = new Map<string, Map<number, string>>();
      it("les fichiers correspondent aux empreintes du cache", async () => {
        for (const d of c.documents) {
          const buf = fs.readFileSync(path.join(process.cwd(), d.path));
          expect(createHash("sha256").update(buf).digest("hex"), d.filename).toBe(d.sha256);
          const parsed = await parseDocument(buf, d.filename);
          pages.set(d.key, new Map(parsed.pages.map((p) => [p.page, p.text])));
        }
      });
      it("chaque citation existe mot pour mot dans la page citée", () => {
        const all: { where: string; s: CachedSource }[] = [];
        const walk = (o: unknown, where: string) => {
          if (Array.isArray(o)) return o.forEach((x, i) => walk(x, `${where}[${i}]`));
          if (o && typeof o === "object") {
            const r = o as Record<string, unknown>;
            if (typeof r.docKey === "string" && typeof r.quote === "string") all.push({ where, s: r as unknown as CachedSource });
            else for (const [k, v] of Object.entries(r)) walk(v, `${where}.${k}`);
          }
        };
        walk({ variants: c.variants, qa: c.qa, claims: c.claims, deepDives: c.deepDives, portfolio: c.portfolio }, c.slug);
        expect(all.length).toBeGreaterThan(50);
        const bad = all.filter(({ s }) => s.kind === "text" && !containsQuote(pages.get(s.docKey)?.get(s.page) ?? "", s.quote));
        expect(bad.map((b) => `${b.where} → ${b.s.docKey} p.${b.s.page} « ${b.s.quote} »`)).toEqual([]);
      });
      it("le mémo a toujours une section risques et aucun bloc chiffré sans source", () => {
        for (const v of c.variants) {
          expect(v.memo.sections.find((s) => s.key === "risks")?.blocks.length, `${v.id} risques`).toBeGreaterThan(0);
          const orphan = v.memo.sections.flatMap((s) => s.blocks).filter((b) => hasFigure(b.text) && b.sources.length === 0);
          expect(orphan.map((b) => b.text)).toEqual([]);
        }
      });
      it("chaque champ renseigné a une source", () => {
        for (const v of c.variants) {
          expect(v.screening.fiche.filter((x) => x.value && x.sources.length === 0).map((x) => x.key)).toEqual([]);
          expect(v.screening.questions).toHaveLength(10);
        }
      });
      it("les extraits des sources externes existent dans leur source", () => {
        for (const cl of c.claims) for (const e of cl.external) {
          const src = c.externalSources.find((s) => e.url.endsWith(`/${s.id}`));
          expect(src, cl.id).toBeDefined();
          expect(containsQuote(src!.body.join("\n"), e.excerpt), `${cl.id} : ${e.excerpt}`).toBe(true);
        }
      });
    });
  }
});
