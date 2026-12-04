/**
 * Matériaux fournis par l'utilisateur : un sous-dossier de `materials/` par société.
 *
 *   materials/<societe>/deal.json        (facultatif : nom, thématique, stade, tour, portefeuille)
 *   materials/<societe>/*.pdf|xlsx|…     deck, data room, reportings (sous-dossiers libres)
 *   materials/<societe>/inbox/…          fichiers gardés de côté pour être déposés en direct
 *
 * Les fichiers sont ingérés au seed. L'analyse est lancée si un modèle est connecté ;
 * sinon le dossier est indexé, interrogeable, et attend le connecteur.
 */
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db/client";
import { ROOT } from "./env";
import { demoVehicle } from "./fund-config";
import { slugify } from "./util";
import { formatOf } from "./ingest/parse";

type DealJson = { name?: string; legalName?: string; tagline?: string; theme?: string; country?: string; city?: string; foundedYear?: number; website?: string; notes?: string; stage?: string; round?: { name?: string; amountMEUR?: number; preMoneyMEUR?: number }; portfolio?: { status?: string; investedAt?: string; ticketMEUR?: number; ownershipPct?: number; vehicle?: string; impactKpi?: { label: string; unit: string }; plan?: Record<string, Record<string, number>>; covenants?: unknown[] } };

function walk(dir: string, skip: string[]): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return skip.includes(e.name.toLowerCase()) ? [] : walk(full, skip);
    return formatOf(e.name) && !e.name.startsWith(".") && e.name.toLowerCase() !== "readme.md" ? [full] : [];
  });
}

export function listMaterials(): { slug: string; dir: string; files: string[]; inbox: string[]; meta: DealJson }[] {
  const base = path.join(ROOT, "materials");
  if (!fs.existsSync(base)) return [];
  return fs
    .readdirSync(base, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith(".") && !e.name.startsWith("_"))
    .map((e) => {
      const dir = path.join(base, e.name);
      let meta: DealJson = {};
      try {
        meta = JSON.parse(fs.readFileSync(path.join(dir, "deal.json"), "utf8"));
      } catch {
        /* deal.json est facultatif */
      }
      return { slug: slugify(e.name), dir, files: walk(dir, ["inbox"]).sort(), inbox: walk(path.join(dir, "inbox"), []).sort(), meta };
    })
    .filter((m) => m.files.length > 0);
}

export async function importMaterials(owner: { id: string }): Promise<{ slug: string; documents: number; mode: string }[]> {
  const db = await getDb();
  const { createDeal } = await import("./modules/deals");
  const { ingestDocument } = await import("./ingest");
  const { runAnalysis } = await import("./modules/analysis");
  const out: { slug: string; documents: number; mode: string }[] = [];
  for (const m of listMaterials()) {
    let [deal] = await db.select().from(schema.deals).where(eq(schema.deals.slug, m.slug));
    const j = m.meta;
    deal ??= await createDeal({ name: j.name ?? path.basename(m.dir).replace(/[_-]+/g, " "), slug: m.slug, legalName: j.legalName ?? "", tagline: j.tagline ?? "", theme: j.theme ?? "", country: j.country ?? "", city: j.city ?? "", foundedYear: j.foundedYear ?? null, website: j.website ?? "", notes: j.notes ?? "", stage: j.stage ?? "screening", roundName: j.round?.name ?? "", roundAmountMeur: j.round?.amountMEUR ?? null, preMoneyMeur: j.round?.preMoneyMEUR ?? null }, owner);
    let added = 0;
    // Le deck d'abord : c'est lui qui fonde la première version de l'analyse.
    const ordered = [...m.files].sort((a, b) => Number(/deck|pitch/i.test(b)) - Number(/deck|pitch/i.test(a)));
    for (const file of ordered) {
      try {
        const r = await ingestDocument({ dealId: deal.id, buffer: fs.readFileSync(file), filename: path.basename(file), userId: owner.id });
        if (!r.duplicate) added++;
      } catch (e) {
        console.warn(`[worms] materials : ${path.relative(ROOT, file)} ignoré — ${(e as Error).message}`);
      }
    }
    // Une participation : le dossier passe en portefeuille, avec ce que le véhicule y a investi.
    if (j.portfolio) {
      await db.update(schema.deals).set({ stage: "portfolio", ticketMeur: j.portfolio.ticketMEUR ?? null }).where(eq(schema.deals.id, deal.id));
      const { follow } = await import("./modules/portfolio");
      await follow(deal.id, owner.id, { status: j.portfolio.status ?? "participation", investedAt: j.portfolio.investedAt ?? null, ticketMeur: j.portfolio.ticketMEUR ?? null, ownershipPct: j.portfolio.ownershipPct ?? null, impactKpiLabel: j.portfolio.impactKpi?.label ?? "KPI d'impact principal", impactKpiUnit: j.portfolio.impactKpi?.unit ?? "", plan: j.portfolio.plan ?? {}, covenants: j.portfolio.covenants ?? [] });
      if (j.portfolio.ticketMEUR && !(await db.select().from(schema.vehicleHoldings).where(eq(schema.vehicleHoldings.dealId, deal.id))).length) await db.insert(schema.vehicleHoldings).values({ id: `hld_${deal.id}`, dealId: deal.id, vehicleKey: j.portfolio.vehicle ?? demoVehicle() ?? "", investedMeur: j.portfolio.ticketMEUR, ownershipPct: j.portfolio.ownershipPct ?? null, date: j.portfolio.investedAt ?? new Date().toISOString().slice(0, 10) });
    }
    let mode = "inchangé";
    if (added > 0) {
      try {
        mode = (await runAnalysis({ dealId: deal.id, userId: owner.id, trigger: `Import de ${added} document${added > 1 ? "s" : ""} depuis materials/` })).mode;
      } catch (e) {
        mode = `échec : ${(e as Error).message}`;
      }
    }
    out.push({ slug: m.slug, documents: added, mode });
    console.log(`[worms] materials/${path.basename(m.dir)} : ${added} document(s) ajouté(s), analyse ${mode}.`);
  }
  return out;
}
