/** Deals : création, dépôt de documents, liste des dossiers ouverts à une personne. */
import { cache } from "react";
import { desc, eq, inArray, ne } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import type { SessionUser } from "../auth";
import { newId, sha256, slugify, UserError } from "../util";
import { findDemoDoc } from "../demo/cache";
import { ingestDocument } from "../ingest";
import { createJob, launch, setStep } from "../jobs";
import { ANALYSIS_STEPS, runAnalysis } from "./analysis";
import { audit } from "../ai/client";

export type DealRow = typeof schema.deals.$inferSelect;

export async function createDeal(input: Partial<typeof schema.deals.$inferInsert> & { name: string }, creator: { id: string } | null): Promise<DealRow> {
  const db = await getDb();
  const id = newId("deal");
  let slug = input.slug ?? slugify(input.name);
  const taken = await db.select({ slug: schema.deals.slug }).from(schema.deals);
  if (taken.some((t) => t.slug === slug)) slug = `${slug}-${id.slice(-4)}`;
  await db.insert(schema.deals).values({ ...input, id, slug, ownerId: input.ownerId ?? creator?.id ?? null });
  // L'équipe d'investissement est membre de chaque deal ; le compte invité ne l'est d'aucun.
  const team = await db.select().from(schema.users).where(ne(schema.users.role, "invite"));
  if (team.length) await db.insert(schema.dealMembers).values(team.map((u) => ({ dealId: id, userId: u.id })));
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, id));
  return deal;
}

export type DealCard = DealRow & { flags: { critique: number; majeur: number; mineur: number }; docs: number; versionMode: string | null; ownerName: string | null };

/** Les dossiers ouverts à la personne ; mis en cache pour la durée d'une requête (layout, page, Aujourd'hui). */
export const listDeals = cache(async (user: SessionUser): Promise<DealCard[]> => {
  const db = await getDb();
  const memberships = await db.select({ dealId: schema.dealMembers.dealId }).from(schema.dealMembers).where(eq(schema.dealMembers.userId, user.id));
  if (memberships.length === 0) return [];
  const ids = memberships.map((m) => m.dealId);
  const deals = await db.select().from(schema.deals).where(inArray(schema.deals.id, ids));
  // Seules les colonnes utiles : la liste sert sur chaque page (barre latérale, palette), les analyses complètes n'y ont pas leur place.
  const [versions, docs, users] = await Promise.all([
    db.select({ id: schema.versions.id, dealId: schema.versions.dealId, mode: schema.versions.mode }).from(schema.versions).where(inArray(schema.versions.dealId, ids)).orderBy(desc(schema.versions.number)),
    db.select({ dealId: schema.documents.dealId }).from(schema.documents).where(inArray(schema.documents.dealId, ids)),
    db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users),
  ]);
  const latest = deals.map((d) => versions.find((x) => x.dealId === d.id)).filter((v) => v !== undefined);
  const extractions = latest.length ? await db.select({ versionId: schema.extractions.versionId, redFlags: schema.extractions.redFlags }).from(schema.extractions).where(inArray(schema.extractions.versionId, latest.map((v) => v.id))) : [];
  return deals
    .map((d) => {
      const v = latest.find((x) => x.dealId === d.id);
      const flags = ((v && extractions.find((e) => e.versionId === v.id)?.redFlags) ?? []) as { severity: "critique" | "majeur" | "mineur" }[];
      return {
        ...d,
        flags: { critique: flags.filter((f) => f.severity === "critique").length, majeur: flags.filter((f) => f.severity === "majeur").length, mineur: flags.filter((f) => f.severity === "mineur").length },
        docs: docs.filter((x) => x.dealId === d.id).length,
        versionMode: v?.mode ?? null,
        ownerName: users.find((u) => u.id === d.ownerId)?.name ?? null,
      };
    })
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
});

export type UploadFile = { name: string; buffer: Buffer };

export type StartupInput = { vehicleKey?: string; name: string; website?: string; origin?: string; tagline?: string; theme?: string; city?: string; roundName?: string; roundAmountMeur?: number | null };

/**
 * Ajout d'une startup : le dossier est créé en screening avec ce que la personne a validé dans le
 * formulaire (pré-rempli depuis le deck). Les pièces sont indexées ; l'analyse attend qu'on la lance.
 */
export async function createStartup(user: SessionUser, input: StartupInput, files: UploadFile[], opts: { analyze?: boolean } = {}): Promise<{ dealId: string; slug: string; jobId: string | null }> {
  const name = input.name?.trim();
  if (!name) throw new UserError("Renseignez le nom de la société.");
  if (files.length > 20) throw new UserError("Vingt fichiers au plus à la création du dossier.");
  if (files.reduce((a, f) => a + f.buffer.length, 0) > 50 * 1024 * 1024) throw new UserError("Les pièces dépassent 50 Mo au total.");
  const website = input.website?.trim() ? (/^https?:\/\//.test(input.website.trim()) ? input.website.trim() : `https://${input.website.trim()}`) : "";
  const db = await getDb();
  const demo = files.map((f) => findDemoDoc(sha256(f.buffer))).find(Boolean);
  const fields = { name, website, origin: input.origin?.trim() || "Ajout manuel", tagline: input.tagline?.trim() ?? "", theme: input.theme ?? "", city: input.city?.trim() ?? "", roundName: input.roundName?.trim() ?? "", roundAmountMeur: input.roundAmountMeur ?? null, stage: "screening", vehicleKey: input.vehicleKey ?? "" };
  let deal: DealRow | undefined;
  if (demo) {
    const c = demo.company;
    [deal] = await db.select().from(schema.deals).where(eq(schema.deals.demoSlug, c.slug));
    if (deal) throw new UserError(`${deal.name} est déjà dans le dealflow.`, 409);
    deal = await createDeal({ ...fields, slug: c.slug, legalName: c.legalName, country: c.country, foundedYear: c.foundedYear, preMoneyMeur: c.round.preMoneyMEUR ?? null, demoSlug: c.slug }, user);
  } else {
    const [same] = await db.select().from(schema.deals).where(eq(schema.deals.name, name));
    if (same) throw new UserError(`Un dossier « ${same.name} » existe déjà.`, 409);
    deal = await createDeal(fields, user);
  }
  await audit("deal.cree", { nom: deal.name, pieces: files.map((f) => f.name), source: fields.origin }, { dealId: deal.id, userId: user.id });
  // Le logo est cherché sur le site de la société, sans retarder la création du dossier.
  if (website) {
    const { refreshLogoInBackground } = await import("./logo");
    refreshLogoInBackground(deal.id, user.id);
  }
  if (files.length === 0) return { dealId: deal.id, slug: deal.slug, jobId: null };
  const theDeal = deal;
  // Import en masse : l'analyse suit la lecture, dans la même tâche.
  const jobId = await createJob("upload", theDeal.id, { files: files.map((f) => f.name) }, [{ key: "ingest", label: files.length > 1 ? `Lecture de ${files.length} documents` : "Lecture du document" }, ...(opts.analyze ? ANALYSIS_STEPS : [])]);
  launch(jobId, async () => {
    await setStep(jobId, "ingest", "doing");
    for (const f of files) await ingestDocument({ dealId: theDeal.id, buffer: f.buffer, filename: f.name, userId: user.id });
    await setStep(jobId, "ingest", "done", `${files.length} document${files.length > 1 ? "s" : ""} indexé${files.length > 1 ? "s" : ""}`);
    if (!opts.analyze) return { dealId: theDeal.id, slug: theDeal.slug };
    const res = await runAnalysis({ dealId: theDeal.id, userId: user.id, trigger: "Analyse initiale", jobId });
    return { dealId: theDeal.id, slug: theDeal.slug, version: res.version, mode: res.mode };
  });
  return { dealId: theDeal.id, slug: theDeal.slug, jobId };
}

/** « Lancer l'analyse » : toutes les pièces du dossier, en tâche de fond. */
export async function startAnalysis(user: SessionUser, dealId: string): Promise<{ jobId: string }> {
  const db = await getDb();
  const docs = await db.select().from(schema.documents).where(eq(schema.documents.dealId, dealId));
  if (docs.length === 0) throw new UserError("Ajoutez au moins le deck avant de lancer l'analyse.");
  const jobId = await createJob("analysis", dealId, {}, ANALYSIS_STEPS);
  launch(jobId, async () => {
    const res = await runAnalysis({ dealId, userId: user.id, trigger: "Analyse initiale", jobId });
    return { version: res.version, created: res.created, mode: res.mode };
  });
  return { jobId };
}

/**
 * Dépôt de fichiers. Sans dealId, crée le deal à partir du premier fichier (le deck).
 * Rend tout de suite un identifiant de tâche : l'ingestion et l'analyse se poursuivent en arrière-plan.
 */
export async function startUpload(user: SessionUser, dealId: string | null, files: UploadFile[], meta: { website?: string; notes?: string; origin?: string; provenance?: (dealDomain: string) => "startup" | "tiers"; folder?: string } = {}): Promise<{ dealId: string; jobId: string; slug: string }> {
  if (files.length === 0) throw new UserError("Aucun fichier reçu.");
  const db = await getDb();
  let deal: DealRow | undefined;
  if (dealId) {
    [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId));
    if (!deal) throw new UserError("Dossier introuvable.", 404);
  } else {
    const demo = findDemoDoc(sha256(files[0].buffer));
    if (demo) {
      const c = demo.company;
      [deal] = await db.select().from(schema.deals).where(eq(schema.deals.demoSlug, c.slug));
      // Le dossier d'exemple existe déjà : on n'y ajoute des pièces que si on en est membre.
      if (deal) { const { requireDeal } = await import("../auth"); await requireDeal(user, deal.id); }
      deal ??= await createDeal({ name: c.name, slug: c.slug, legalName: c.legalName, tagline: c.tagline, theme: c.theme, country: c.country, city: c.city, foundedYear: c.foundedYear, website: c.website, stage: "screening", roundName: c.round.name, roundAmountMeur: c.round.amountMEUR, preMoneyMeur: c.round.preMoneyMEUR ?? null, demoSlug: c.slug, notes: meta.notes ?? "" }, user);
    } else {
      const name = files[0].name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\b(deck|pitch|serie [a-d]|20\d\d.*)\b/gi, "").trim() || "Nouveau dossier";
      deal = await createDeal({ name, stage: "screening", origin: meta.origin ?? "Dépôt manuel", website: meta.website ?? "", notes: meta.notes ?? "" }, user);
    }
  }
  const theDeal = deal;
  const jobId = await createJob("upload", theDeal.id, { files: files.map((f) => f.name) }, [{ key: "ingest", label: files.length > 1 ? `Indexation de ${files.length} documents` : "Indexation du document" }, ...ANALYSIS_STEPS]);
  launch(jobId, async () => {
    await setStep(jobId, "ingest", "doing");
    const added: string[] = [];
    const reportings: string[] = [];
    for (const f of files) {
      const domain = theDeal.website.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
      const r = await ingestDocument({ dealId: theDeal.id, buffer: f.buffer, filename: f.name, userId: user.id, provenance: meta.provenance?.(domain), folder: meta.folder });
      if (!r.duplicate) added.push(f.name);
      if (r.category === "reporting") reportings.push(r.id);
    }
    await setStep(jobId, "ingest", "done", added.length ? `${added.length} nouveau${added.length > 1 ? "x" : ""}` : "Déjà présent dans le dossier");
    // Un reporting d'une société suivie alimente aussi le portefeuille.
    if (reportings.length) {
      const { autoImportReports } = await import("./portfolio");
      await autoImportReports(theDeal.id, reportings, user.id);
    }
    const res = await runAnalysis({ dealId: theDeal.id, userId: user.id, trigger: added.length === 1 ? `Ajout de « ${added[0]} »` : added.length ? `Ajout de ${added.length} documents` : "Relance de l'analyse", jobId });
    await audit("document.depot", { fichiers: files.map((f) => f.name), version: res.version }, { dealId: theDeal.id, userId: user.id });
    return { dealId: theDeal.id, slug: theDeal.slug, version: res.version, created: res.created, mode: res.mode };
  });
  return { dealId: theDeal.id, jobId, slug: theDeal.slug };
}

/** Ticket envisagé par le fonds dans le tour (M€), ou null pour le retirer. */
export async function setDealTicket(user: SessionUser, dealId: string, ticket: number | null) {
  const db = await getDb();
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId));
  if (!deal) throw new UserError("Dossier introuvable.", 404);
  if (ticket !== null) {
    if (!Number.isFinite(ticket) || ticket <= 0 || ticket > 5000) throw new UserError("Le ticket s'écrit en millions d'euros, par exemple 8.");
    if (deal.roundAmountMeur && ticket > deal.roundAmountMeur) throw new UserError(`Le ticket dépasse le tour (${deal.roundAmountMeur.toLocaleString("fr-FR")} M€).`);
  }
  const value = ticket === null ? null : Math.round(ticket * 100) / 100;
  await db.update(schema.deals).set({ ticketMeur: value, updatedAt: new Date() }).where(eq(schema.deals.id, dealId));
  await audit("deal.ticket", { ticket: value === null ? "retiré" : `${value} M€` }, { dealId, userId: user.id });
}
