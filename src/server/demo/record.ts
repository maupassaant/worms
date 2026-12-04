/**
 * Fige les analyses d'un deal dans le cache du mode démo (demo/cache/<slug>.json) et copie
 * ses documents dans demo/files/<slug>/. Après quoi le dossier se rejoue sans aucun modèle.
 * C'est ainsi que les matériaux de l'utilisateur, analysés une fois avec une clé, deviennent
 * une démo garantie hors ligne.
 */
import fs from "node:fs";
import path from "node:path";
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { ROOT } from "../env";
import { storage } from "../storage";
import { getAnalysis, listVersions, type Change } from "../modules/analysis";
import type { CachedCompany, CachedSource, CachedVariant } from "@/lib/demo-types";
import type { Source, StageKey, ThemeKey } from "@/lib/schemas";

export async function recordDeal(dealId: string, opts: { cacheDir?: string; filesDir?: string } = {}): Promise<{ slug: string; variants: number; documents: number; file: string } | null> {
  const db = await getDb();
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId));
  if (!deal) return null;
  const versions = (await listVersions(dealId)).filter((v) => v.mode !== "pending").reverse();
  if (versions.length === 0) return null;
  const docs = await db.select().from(schema.documents).where(eq(schema.documents.dealId, dealId));
  const keyOf = new Map(docs.map((d) => [d.id, d.key]));
  const toCached = (s: Source): CachedSource => ({ docKey: keyOf.get(s.documentId) ?? "", page: s.page, quote: s.quote, kind: s.kind });
  // Parcourt une sortie et remplace chaque Source par sa forme de cache.
  const swap = <T,>(o: T): T => {
    if (Array.isArray(o)) return o.map(swap) as T;
    if (o && typeof o === "object") {
      const r = o as Record<string, unknown>;
      if (typeof r.documentId === "string" && typeof r.quote === "string" && "verified" in r) return toCached(r as unknown as Source) as T;
      return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, swap(v)])) as T;
    }
    return o;
  };

  const cacheDir = opts.cacheDir ?? path.join(ROOT, "demo/cache");
  const filesDir = path.join(opts.filesDir ?? path.join(ROOT, "demo/files"), deal.slug);
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.mkdirSync(filesDir, { recursive: true });
  const documents: CachedCompany["documents"] = [];
  for (const d of docs.filter((x) => x.status === "indexed")) {
    const file = path.join(filesDir, d.filename);
    fs.writeFileSync(file, await storage.get(d.storagePath));
    documents.push({ key: d.key, filename: d.filename, title: d.title, category: d.category, inbox: false, period: d.period, sha256: d.sha256, pages: d.pages, path: path.relative(ROOT, file) });
  }

  const variants: CachedVariant[] = [];
  for (const v of versions) {
    const a = await getAnalysis(dealId, v.number);
    if (!a?.screening || !a.memo) continue;
    const change = v.change as Change | null;
    variants.push(swap({ id: `v${v.number}`, label: v.label, requires: v.documentKeys, change: change ? { headline: change.headline, reasons: change.reasons } : null, screening: a.screening, memo: { sections: a.memo.sections } }) as unknown as CachedVariant);
  }
  const latest = await getAnalysis(dealId);
  const qa = await db.select().from(schema.qaMessages).where(eq(schema.qaMessages.dealId, dealId)).orderBy(asc(schema.qaMessages.createdAt));
  const dives = await db.select().from(schema.deepDives).where(eq(schema.deepDives.dealId, dealId));
  const company: CachedCompany = {
    cacheVersion: 1,
    slug: deal.slug,
    name: deal.name,
    legalName: deal.legalName,
    tagline: deal.tagline,
    theme: deal.theme as ThemeKey,
    country: deal.country,
    city: deal.city,
    foundedYear: deal.foundedYear ?? 0,
    website: deal.website,
    stage: deal.stage as StageKey,
    inboxOnly: false,
    round: { name: deal.roundName, amountMEUR: deal.roundAmountMeur ?? 0, preMoneyMEUR: deal.preMoneyMeur ?? undefined },
    owner: "associate",
    documents,
    variants,
    qa: qa.filter((q) => q.mode === "live").map((q, i) => ({ id: `${deal.slug}-q${i + 1}`, question: q.question, answerable: q.answerable, answer: q.answer, sources: swap(q.sources as Source[]) as unknown as CachedSource[], must_include: [] })),
    externalSources: [],
    claims: swap(latest?.claims ?? []).filter((c) => c.deck_source) as unknown as CachedCompany["claims"],
    deepDives: dives.filter((d) => d.mode === "live").map((d) => swap({ target: d.target, conclusion: d.conclusion, blocks: d.blocks, next_steps: d.nextSteps })) as unknown as CachedCompany["deepDives"],
    team: { comments: [], tasks: [], opinions: [] },
    portfolio: null,
  };
  const file = path.join(cacheDir, `${deal.slug}.json`);
  fs.writeFileSync(file, JSON.stringify(company, null, 1) + "\n");
  const indexFile = path.join(cacheDir, "index.json");
  const index = fs.existsSync(indexFile) ? (JSON.parse(fs.readFileSync(indexFile, "utf8")) as { cacheVersion: number; companies: string[] }) : { cacheVersion: 1, companies: [] };
  if (!index.companies.includes(deal.slug)) index.companies.push(deal.slug);
  fs.writeFileSync(indexFile, JSON.stringify(index, null, 1) + "\n");
  return { slug: deal.slug, variants: variants.length, documents: documents.length, file: path.relative(ROOT, file) };
}
