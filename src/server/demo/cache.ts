/**
 * Cache du mode démo : sorties IA précalculées, versionnées dans Git (demo/cache).
 * Les fichiers sont reconnus par leur empreinte SHA-256 : déposer un fichier de
 * démonstration dans l'interface retrouve donc son analyse, quel que soit son nom.
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../env";
import type { CachedCompany, CachedDoc, CachedVariant } from "@/lib/demo-types";

let loaded: CachedCompany[] | null = null;

export function demoCompanies(): CachedCompany[] {
  if (loaded) return loaded;
  const dir = path.join(ROOT, "demo/cache");
  try {
    const index = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8")) as { companies: string[] };
    loaded = index.companies.map((slug) => JSON.parse(fs.readFileSync(path.join(dir, `${slug}.json`), "utf8")) as CachedCompany);
  } catch {
    loaded = [];
  }
  return loaded;
}

export const demoCompany = (slug: string | null | undefined) => (slug ? demoCompanies().find((c) => c.slug === slug) ?? null : null);

export function findDemoDoc(sha256: string): { company: CachedCompany; doc: CachedDoc } | null {
  for (const company of demoCompanies()) {
    const doc = company.documents.find((d) => d.sha256 === sha256);
    if (doc) return { company, doc };
  }
  return null;
}

/** La variante la plus exigeante dont tous les documents requis sont présents. */
export function pickVariant(company: CachedCompany, presentKeys: string[]): CachedVariant | null {
  const have = new Set(presentKeys);
  const ok = company.variants.filter((v) => v.requires.every((k) => have.has(k)));
  return ok.sort((a, b) => b.requires.length - a.requires.length)[0] ?? null;
}

export const readDemoFile = (doc: CachedDoc) => fs.readFileSync(path.join(ROOT, doc.path));
