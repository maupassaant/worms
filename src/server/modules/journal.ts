/** Journal d'audit lu par l'équipe : qui a fait quoi, sur quel dossier, en une phrase. */
import { desc } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { dateFr, stageLabel } from "@/lib/format";
import { ACTION_LABEL } from "@/lib/activity";

type Log = { action: string; detail: Record<string, unknown> };
const TASK: Record<string, string> = { screening: "la fiche de tri", brief: "la synthèse", memo: "le mémo", qa: "une réponse", verification: "le recoupement", deepdive: "un point creusé", change: "l'explication d'une version", mapping: "un mapping de reporting", lp: "une synthèse LP" };

/** Le journal en phrases : qui a fait quoi, sur quel dossier. Le détail brut reste en infobulle. */
function sentence(l: Log, deal: string): string {
  const d = l.detail, s = (k: string) => String(d[k] ?? "");
  const on = deal ? ` ${deal}` : "";
  const T: Record<string, string> = {
    "deal.stade": `a passé${on} de ${stageLabel(s("de"))} à ${stageLabel(s("vers"))}`,
    "deal.reouverture": `a rouvert${on}`,
    "deal.rejet": `a rejeté${on}${d.motif ? ` (${s("motif")})` : ""}`,
    "deal.cree": `a ajouté${on}`,
    "deal.vehicule": `a rattaché${on} à un véhicule`,
    "deal.ticket": `a fixé le ticket de${on}`,
    "deal.logo": `a récupéré le logo de${on}`,
    "deal.logo_retire": `a retiré le logo de${on}`,
    "document.depot": `a déposé un document${deal ? ` dans${on}` : ""}`,
    "document.indexe": `a indexé un document${deal ? ` de${on}` : ""}`,
    "ia.generation": `a produit ${TASK[s("tache")] ?? "une analyse"}${deal ? ` pour${on}` : ""}`,
    "analyse.version": `nouvelle version de l'analyse${deal ? ` de${on}` : ""}`,
    "memo.edition": `a modifié le mémo de${on}`,
    "memo.regeneration": `a régénéré une section du mémo de${on}`,
    "validation.export": `a validé un export${deal ? ` de${on}` : ""}`,
    export: `a exporté ${s("kind") || "un document"}${deal ? ` de${on}` : ""}`,
    "email.confie": `a confié un email (${s("objet")})`,
    "email.mis_dans_la_boucle": `a rattaché un email${deal ? ` à${on}` : ""}`,
    "email.ignore": "a ignoré un expéditeur",
    "portefeuille.suivi": `suit${on} en portefeuille`,
    "portefeuille.reporting_integre": `a intégré un reporting${deal ? ` de${on}` : ""}`,
    "portefeuille.mapping_propose": `a proposé le mapping d'un reporting${deal ? ` de${on}` : ""}`,
    "portefeuille.mapping_valide": `a validé le mapping de${on}`,
    "portefeuille.nouvelle": `a ajouté une nouvelle à${on}`,
    "portefeuille.nouvelle_retiree": `a retiré une nouvelle de${on}`,
    "these.modifiee": "a modifié la thèse du fonds",
    "vehicule.cree": "a créé un véhicule",
    "vehicule.modifie": "a modifié un véhicule",
    "session.ouverture": "s'est connecté",
    "deal.staffing.ajout": `a staffé une personne sur${on}`,
    "deal.staffing.retrait": `a retiré une personne de${on}`,
    "vehicule.these": "a modifié la thèse d'un véhicule",
    "vehicule.these_publiee": "a publié la thèse d'un véhicule",
    "fonds.nom": `a renommé le fonds en ${s("nom")}`,
    "equipe.creee": `a créé l'équipe ${s("nom")}`,
    "equipe.modifiee": `a modifié l'équipe ${s("nom")}`,
    "equipe.supprimee": `a supprimé l'équipe ${s("nom")}`,
    "avis.donne": `a donné son avis sur${on}`,
    "memoire.note": `a ajouté une note${deal ? ` à${on}` : ""}`,
    "memoire.relance": `a planifié une relance de${on}${d.date ? ` au ${dateFr(s("date"))}` : ""}`,
    "question.ajoutee": `a ajouté une question à${on}`,
    "question.envoyee": `a envoyé ${s("questions")} question${Number(d.questions) > 1 ? "s" : ""} pour${on}`,
    "question.archivee": `a archivé une question de${on}`,
    "document.range": `a rangé ${s("pieces")} pièce${Number(d.pieces) > 1 ? "s" : ""} de${on}`,
    "document.quarantaine": `a mis en quarantaine ${s("pieces")} pièce${Number(d.pieces) > 1 ? "s" : ""} de${on}`,
    "document.relache": `a relâché ${s("pieces")} pièce${Number(d.pieces) > 1 ? "s" : ""} de${on}`,
    "email.releve": `a relevé la boîte du fonds : ${s("nouveaux")} nouveau${Number(d.nouveaux) > 1 ? "x" : ""} message${Number(d.nouveaux) > 1 ? "s" : ""}`,
    "boite.configuree": `a configuré la boîte du fonds (${s("fournisseur")}, ${s("adresse")})`,
  };
  return T[l.action] ?? `· ${(ACTION_LABEL[l.action] ?? "action").toLowerCase()}${deal ? ` (${deal})` : ""}`;
}


const JOURNAL_FILTERS: Record<string, (a: string) => boolean> = {
  dossiers: (a) => a.startsWith("deal.") || a.startsWith("document.") || a.startsWith("memoire.") || a.startsWith("question.") || a.startsWith("avis.") || a.startsWith("memo.") || a.startsWith("validation.") || a === "export",
  portefeuille: (a) => a.startsWith("portefeuille."),
  boite: (a) => a.startsWith("email.") || a.startsWith("boite."),
};

/** Les dernières actions, en phrases, filtrées si besoin. Le travail interne de la machine (appels, logos) n'y figure pas. */
export async function journal(filter: string | null, limit = 80) {
  const db = await getDb();
  const [logs, users, deals] = await Promise.all([
    db.select().from(schema.auditLog).orderBy(desc(schema.auditLog.at)).limit(600),
    db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users),
    db.select({ id: schema.deals.id, name: schema.deals.name }).from(schema.deals),
  ]);
  const hidden = new Set(["ia.appel", "deal.logo", "document.indexe", "analyse.version"]);
  const f = filter ? JOURNAL_FILTERS[filter] : null;
  return logs.filter((l) => !hidden.has(l.action) && (!f || f(l.action))).slice(0, limit).map((l) => {
    const deal = deals.find((d) => d.id === l.dealId)?.name ?? "";
    return { id: l.id, at: l.at.toISOString(), who: users.find((u) => u.id === l.userId)?.name ?? "Worms", text: sentence(l, deal) };
  });
}
