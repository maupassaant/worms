/**
 * Seed reproductible, lancé automatiquement au premier démarrage (base vide).
 *  1. Comptes de démonstration, un par rôle.
 *  2. Jeux d'exemple précalculés (demo/cache) : documents ingérés, versions rejouées dans l'ordre.
 *  3. Matériaux fournis par l'utilisateur (materials/<dossier>) : ingérés, analysés si un modèle est connecté.
 */
import { and, eq } from "drizzle-orm";
import { rawDb, schema } from "./db/client";
import { hashPassword } from "./auth";
import fs from "node:fs";
import path from "node:path";
import { newId, slugify } from "./util";
import { ROOT } from "./env";
import { demoVehicle } from "./fund-config";
import { storage } from "./storage";
import { demoCompanies, readDemoFile } from "./demo/cache";

export const DEMO_PASSWORD = "worms-demo";
export const DEMO_USERS = [
  { role: "analyste", email: "analyste@worms.demo", name: "Camille Roy", title: "Analyste" },
  { role: "associate", email: "associate@worms.demo", name: "Sacha Morin", title: "Associate" },
  { role: "partner", email: "partner@worms.demo", name: "Hélène Vasseur", title: "Partner" },
  { role: "impact", email: "impact@worms.demo", name: "Noé Lambert", title: "Responsable impact" },
  { role: "invite", email: "invite@worms.demo", name: "Compte invité", title: "Sans accès aux dossiers" },
];

const daysAgo = (n: number) => new Date(Date.now() - n * 864e5);

/** Logo d'une société d'exemple : dessiné pour la démo (demo/logos), conservé comme un logo récupéré. */
async function demoLogo(dealId: string, name: string): Promise<string> {
  const file = path.join(ROOT, "demo/logos", `${slugify(name)}.svg`);
  if (!fs.existsSync(file)) return "";
  await storage.put(`logos/${dealId}.svg`, fs.readFileSync(file));
  return `/api/logos/${dealId}?f=svg&v=demo`;
}

export async function seedIfEmpty() {
  const db = await rawDb();
  const existing = await db.select({ id: schema.users.id }).from(schema.users).limit(1);
  if (existing.length) return;
  const t0 = Date.now();
  console.log("[worms] base vide : chargement des données de démonstration…");
  const prevPace = process.env.WORMS_DEMO_PACE;
  process.env.WORMS_DEMO_PACE = "0";
  try {
    const hash = hashPassword(DEMO_PASSWORD);
    const users = DEMO_USERS.map((u) => ({ id: newId("usr"), ...u, passwordHash: hash }));
    await db.insert(schema.users).values(users);
    const byRole = (r: string) => users.find((u) => u.role === r)!;
    // Deux équipes d'exemple, pour montrer le regroupement sur la page Équipe.
    for (const [name, roles] of [["Climat & industrie", ["associate", "partner", "impact"]], ["Santé", ["analyste", "impact"]]] as const) {
      const id = newId("team");
      await db.insert(schema.teams).values({ id, name, createdBy: byRole("partner").id });
      await db.insert(schema.teamMembers).values(roles.map((r) => ({ teamId: id, userId: byRole(r).id })));
    }

    // Import différé : ces modules appellent getDb(), qui attend la fin de ce seed.
    // Le seed tourne donc avec `rawDb`, exposé via le drapeau ci-dessous.
    (globalThis as { __wormsSeeding?: boolean }).__wormsSeeding = true;
    await (await import("./modules/vehicles")).seedVehicles();
    const { createDeal } = await import("./modules/deals");
    const { ingestDocument } = await import("./ingest");
    const { runAnalysis } = await import("./modules/analysis");

    for (const c of demoCompanies()) {
      if (c.inboxOnly) continue;
      const owner = byRole(c.owner) ?? byRole("associate");
      const deal = await createDeal({ name: c.name, slug: c.slug, legalName: c.legalName, tagline: c.tagline, theme: c.theme, country: c.country, city: c.city, foundedYear: c.foundedYear, website: c.website, stage: c.stage, roundName: c.round.name, roundAmountMeur: c.round.amountMEUR, preMoneyMeur: c.round.preMoneyMEUR ?? null, demoSlug: c.slug, ownerId: owner.id }, owner);
      // Ticket envisagé sur le dossier d'exemple : 10 M€ dans une Série B de 30 M€ (donnée de démonstration).
      await db.update(schema.deals).set({ logoUrl: await demoLogo(deal.id, c.name), ticketMeur: c.slug === "oriel" ? 10 : null }).where(eq(schema.deals.id, deal.id));
      const seeded = c.documents.filter((d) => !d.inbox);
      const done = new Set<string>();
      const add = async (keys: string[]) => {
        for (const d of seeded.filter((x) => keys.includes(x.key) && !done.has(x.key))) {
          await ingestDocument({ dealId: deal.id, buffer: readDemoFile(d), filename: d.filename, userId: owner.id, key: d.key, title: d.title, category: d.category, period: d.period });
          done.add(d.key);
        }
      };
      // On rejoue l'histoire du dossier : chaque variante atteignable crée une version.
      const reachable = c.variants.filter((v) => v.requires.every((k) => seeded.some((d) => d.key === k))).sort((a, b) => a.requires.length - b.requires.length);
      for (let i = 0; i < reachable.length; i++) {
        const v = reachable[i];
        const last = i === reachable.length - 1;
        await add(last ? seeded.filter((d) => d.category !== "reporting").map((d) => d.key) : v.requires);
        const res = await runAnalysis({ dealId: deal.id, userId: owner.id, trigger: i === 0 ? "Dépôt du deck" : "Ouverture de la data room" });
        if (res.created) await db.update(schema.versions).set({ createdAt: daysAgo((reachable.length - 1 - i) * 5 + 4) }).where(and(eq(schema.versions.dealId, deal.id), eq(schema.versions.number, res.version)));
      }
      await add(seeded.map((d) => d.key));
      // Les reportings d'exemple sont datés comme reçus, 40 jours après la fin de leur trimestre.
      for (const d of seeded.filter((x) => x.category === "reporting" && x.period)) {
        const [y, q] = d.period!.split("-T").map(Number);
        const received = new Date(Date.UTC(y, q * 3, 0) + 40 * 864e5);
        if (received < new Date()) await db.update(schema.documents).set({ createdAt: received }).where(and(eq(schema.documents.dealId, deal.id), eq(schema.documents.key, d.key)));
      }

      if (c.externalSources.length) await db.insert(schema.externalSources).values(c.externalSources.map((s) => ({ id: newId("xsrc"), dealSlug: c.slug, sourceId: s.id, title: s.title, publisher: s.publisher, kind: s.kind, date: s.date, body: s.body })));
      for (const m of c.team.comments) await db.insert(schema.comments).values({ id: newId("cmt"), dealId: deal.id, target: m.target, userId: byRole(m.by).id, text: m.text, createdAt: daysAgo(m.daysAgo) });
      for (const t of c.team.tasks) await db.insert(schema.tasks).values({ id: newId("tsk"), dealId: deal.id, target: t.target ?? null, title: t.title, assigneeId: byRole(t.assignee).id, dueDate: new Date(Date.now() + t.dueInDays * 864e5).toISOString().slice(0, 10), done: Boolean(t.done), createdBy: owner.id });
      // Parcours et équipe du dossier : il a franchi les étapes une à une, et toute l'équipe y est staffée.
      const order = ["screening", "phase1", "phase2", "dd", "portfolio"];
      const reached = order.slice(0, order.indexOf(c.stage) + 1);
      const first = 34;
      await db.update(schema.deals).set({ createdAt: daysAgo(first), stageSince: daysAgo(reached.length > 1 ? 6 : first), origin: "Email entrant" }).where(eq(schema.deals.id, deal.id));
      for (let i = 1; i < reached.length; i++) await db.insert(schema.auditLog).values({ id: newId("log"), at: daysAgo(i === reached.length - 1 ? 6 : first - i * 7), userId: owner.id, dealId: deal.id, action: "deal.stade", detail: { de: reached[i - 1], vers: reached[i] } });
      if (reached.length > 1) await db.insert(schema.dealStaff).values(users.filter((u) => u.role !== "invite").map((u) => ({ dealId: deal.id, userId: u.id })));
      // Suivi de portefeuille : participation si le jeu de données le décrit, simple suivi des reportings sinon.
      if (seeded.some((d) => d.category === "reporting")) {
        const { follow, validateMappings, companyView } = await import("./modules/portfolio");
        const p = c.portfolio;
        await follow(deal.id, owner.id, p ? { status: "participation", investedAt: p.investedAt, ticketMeur: p.ticketMEUR, ownershipPct: p.ownershipPct, impactKpiLabel: p.impactKpi.label, impactKpiUnit: p.impactKpi.unit, plan: p.plan as Record<string, Record<string, number>>, covenants: p.covenants } : { status: "suivi" });
        // Le mapping des reportings déjà reçus a été validé par l'analyste, sauf celui du plus ancien
        // gabarit, laissé en attente pour montrer la validation humaine.
        const view = await companyView(deal.id);
        for (const rep of (view?.pending ?? []).slice(1)) await validateMappings(deal.id, rep.reportId, rep.proposals.map((m) => ({ labelKey: m.labelKey, kpi: m.kpi, multiplier: m.multiplier })), byRole("analyste").id);
      }
      // Avis sur la décision : des messages courts, sur la fiche du dossier.
      for (const o of c.team.opinions) await db.insert(schema.comments).values({ id: newId("cmt"), dealId: deal.id, target: "decision", userId: byRole(o.by).id, text: o.text, createdAt: daysAgo(o.daysAgo) });

    }
    // Fiches de dealflow d'exemple : elles peuplent les étapes et la base des rejets.
    if (process.env.WORMS_SEED_PIPELINE !== "0") {
      const { PIPELINE } = await import("../../demo/pipeline");
      for (const p of PIPELINE) {
        const [stage, since] = p.path[p.path.length - 1];
        const deal = await createDeal({ name: p.name, tagline: p.tagline, theme: p.theme, city: p.city, country: p.country, roundName: p.round, roundAmountMeur: p.amountMEUR, origin: p.origin, stage, rejectReason: p.reject?.reason ?? "", rejectedBy: p.reject ? byRole(p.reject.by).id : null }, byRole(p.owner));
        await db.update(schema.deals).set({ createdAt: daysAgo(p.path[0][1]), stageSince: daysAgo(since), updatedAt: daysAgo(since), logoUrl: await demoLogo(deal.id, p.name), ticketMeur: p.ticketMEUR ?? p.portfolio?.ticketMEUR ?? null }).where(eq(schema.deals.id, deal.id));
        for (let i = 1; i < p.path.length; i++) await db.insert(schema.auditLog).values({ id: newId("log"), at: daysAgo(p.path[i][1]), userId: byRole(p.reject && i === p.path.length - 1 ? p.reject.by : p.owner).id, dealId: deal.id, action: p.path[i][0] === "passed" ? "deal.rejet" : "deal.stade", detail: { de: p.path[i - 1][0], vers: p.path[i][0], ...(p.path[i][0] === "passed" ? { motif: p.reject?.reason } : {}) } });
        if (p.staff?.length) await db.insert(schema.dealStaff).values(p.staff.map((r) => ({ dealId: deal.id, userId: byRole(r).id })));
        // Le deck reçu, pour les fiches encore à l'instruction (demo/samples/pipeline, généré par scripts/pipeline-decks.mjs).
        const deckFile = path.join(ROOT, "demo/samples/pipeline", `${p.name.replace(/\s+/g, "-")}-DECK.pdf`);
        if (fs.existsSync(deckFile)) await ingestDocument({ dealId: deal.id, buffer: fs.readFileSync(deckFile), filename: path.basename(deckFile), userId: byRole(p.owner).id, key: "deck", title: `Deck ${p.name}`, category: "deck" });
        for (const m of p.messages ?? []) await db.insert(schema.comments).values({ id: newId("cmt"), dealId: deal.id, target: "deal", userId: byRole(m.by).id, text: m.text, createdAt: daysAgo(m.daysAgo) });
        // La mémoire garde chaque décision : le refus avec son motif, l'investissement avec son véhicule.
        if (p.reject || p.portfolio) await db.insert(schema.decisions).values({ id: newId("dec"), dealId: deal.id, verdict: p.reject ? "refuser" : "investir", vehicleKey: demoVehicle() ?? "", reason: p.reject?.reason ?? "", userId: byRole(p.reject?.by ?? p.owner).id, at: daysAgo(since) });
        if (p.portfolio) {
          // Les participations d'exemple sont portées par le premier véhicule actif de config/fund.json.
          const on = daysAgo(since).toISOString().slice(0, 10);
          await db.insert(schema.vehicleHoldings).values({ id: newId("hld"), dealId: deal.id, vehicleKey: demoVehicle() ?? "", investedMeur: p.portfolio.ticketMEUR, ownershipPct: p.portfolio.ownershipPct, date: on });
          const { follow } = await import("./modules/portfolio");
          await follow(deal.id, byRole(p.owner).id, { status: "participation", investedAt: on, ticketMeur: p.portfolio.ticketMEUR, ownershipPct: p.portfolio.ownershipPct });
          const date = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
          await db.insert(schema.companyEvents).values(p.portfolio.events.map((e) => ({ id: newId("evt"), dealId: deal.id, kind: e.kind, date: date(e.inDays), title: e.title, body: e.body ?? "", place: e.place ?? "", sourceLabel: e.source ?? "", createdBy: byRole(p.owner).id })));
        }
      }
    }
    // Mémoire du fonds : personnes, qui les connaît, conditions pour revoir et relances.
    {
      const { PEOPLE, COMPANIES } = await import("../../demo/memory");
      const all = await db.select().from(schema.deals);
      const byName = (n: string) => all.find((d) => d.name === n);
      const ids = new Map<string, string>();
      for (const p of PEOPLE) {
        const deal = byName(p.company);
        if (!deal) continue;
        let id = ids.get(p.name);
        if (!id) {
          id = newId("per");
          ids.set(p.name, id);
          await db.insert(schema.people).values({ id, name: p.name, role: p.role, email: p.email ?? "", tags: p.tags ?? [] });
        }
        await db.insert(schema.companyPeople).values({ dealId: deal.id, personId: id, role: p.role, founder: Boolean(p.founder) }).onConflictDoNothing();
        for (const k of p.known ?? []) await db.insert(schema.personLinks).values({ personId: id, userId: byRole(k.by).id, how: k.how }).onConflictDoNothing();
      }
      for (const c of COMPANIES) {
        const deal = byName(c.company);
        if (!deal) continue;
        const follow = c.followUpInDays === undefined ? null : new Date(Date.now() + c.followUpInDays * 864e5).toISOString().slice(0, 10);
        await db.insert(schema.companyMemory).values({ dealId: deal.id, tags: c.tags ?? [], revisitCondition: c.revisit?.condition ?? "", revisitBy: c.revisit ? byRole(c.revisit.by).id : null, followUpAt: follow, updatedAt: deal.stageSince });
        if (follow) await db.insert(schema.auditLog).values({ id: newId("log"), at: deal.stageSince, userId: c.revisit ? byRole(c.revisit.by).id : null, dealId: deal.id, action: "memoire.relance", detail: { date: follow, condition: c.revisit?.condition ?? "" } });
        for (const n of c.notes ?? []) await db.insert(schema.notes).values({ id: newId("note"), dealId: deal.id, userId: byRole(n.by).id, text: n.text, createdAt: daysAgo(n.daysAgo) });
      }
    }
    // Tous les dossiers d'exemple relèvent de la stratégie impact : véhicule pressenti, le premier véhicule actif.
    await db.update(schema.deals).set({ vehicleKey: demoVehicle() ?? "" });
    // Messagerie : le canal général et un message privé, pour que l'écran ne soit pas vide.
    {
      const { ensureGeneral, openConversation } = await import("./modules/messages");
      const general = await ensureGeneral();
      const say = async (conv: string, role: string, text: string, ago: number, mentions: string[] = [], replyTo: string | null = null) => {
        const id = newId("msg");
        await db.insert(schema.chatMessages).values({ id, conversationId: conv, userId: byRole(role).id, text, mentions, replyTo, createdAt: new Date(Date.now() - ago * 60e3) });
        return id;
      };
      const react = (messageId: string, role: string, emoji: string) => db.insert(schema.chatReactions).values({ messageId, userId: byRole(role).id, emoji });
      await say(general, "partner", "Comité d'investissement jeudi 10 h. Oriel Carbon est à l'ordre du jour.", 26 * 60);
      // Des messages qui citent les dossiers et les pièces : le lien mène à l'élément, la page comprise.
      const { refToken } = await import("./modules/refs");
      const dealBy = async (slug: string) => (await db.select().from(schema.deals).where(eq(schema.deals.slug, slug)))[0];
      const oriel = await dealBy("oriel"), volt = await dealBy("voltfleet");
      const docOf = async (key: string) => (oriel ? (await db.select().from(schema.documents).where(eq(schema.documents.dealId, oriel.id))).find((d) => d.key === key) : undefined);
      const [deck, note] = [await docOf("deck"), await docOf("dr-impact")];
      const ref = (kind: "deal" | "doc", x: { id: string } | undefined, page?: number) => (x ? refToken(kind, x.id, page) : "");
      await say(general, "impact", `${refToken("person", byRole("associate").id)} la note de méthode de ${ref("deal", oriel) || "Oriel"} est arrivée : ${ref("doc", note) || "la note"}. Tu peux la croiser avec le deck avant jeudi ?`, 3 * 60, [byRole("associate").id]);
      const arr = await say(general, "partner", `${refToken("person", byRole("associate").id)} tu peux reprendre ${ref("doc", deck, 4) || "le deck"} avant le comité ? L'ARR affiché ne colle pas avec l'export KPI.`, 70, [byRole("associate").id]);
      // Une réponse citée et des réactions : la forme d'un vrai fil d'équipe.
      const answer = await say(general, "associate", "Oui, je refais le calcul sur les seuls abonnements et je mets le résultat dans le mémo.", 62, [], arr);
      await react(arr, "associate", "👍");
      await react(answer, "partner", "👍");
      await react(answer, "impact", "❤️");
      await say(general, "analyste", "Le reporting T3 de Loomcycle est arrivé, je regarde le mapping.", 45);
      const dm = await openConversation({ ...byRole("partner"), email: byRole("partner").email } as never, "direct", [byRole("associate").id]);
      const ask = await say(dm, "partner", `Tu peux me faire un point de cinq minutes sur ${ref("deal", volt) || "Voltfleet"} avant le board ?`, 90);
      await react(ask, "associate", "👍");
      await db.update(schema.conversationMembers).set({ lastReadAt: new Date(Date.now() - 27 * 60 * 60e3) }).where(eq(schema.conversationMembers.conversationId, general));
    }
    const { importMaterials } = await import("./materials");
    await importMaterials(byRole("analyste"));
    // La boîte de réception est relevée une première fois : les emails d'exemple attendent d'être mis dans la boucle.
    const { syncEmails } = await import("./connectors/email");
    await syncEmails().catch((e) => console.warn("[worms] relève des emails ignorée :", (e as Error).message));
  } finally {
    (globalThis as { __wormsSeeding?: boolean }).__wormsSeeding = false;
    if (prevPace === undefined) delete process.env.WORMS_DEMO_PACE;
    else process.env.WORMS_DEMO_PACE = prevPace;
  }
  console.log(`[worms] données de démonstration prêtes en ${((Date.now() - t0) / 1000).toFixed(1)} s.`);
}
