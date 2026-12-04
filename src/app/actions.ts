"use server";
/**
 * Actions serveur. Chacune vérifie la session et l'appartenance au deal avant d'agir,
 * et rend { ok, error } : les erreurs sont formulées pour être lues par un humain.
 */
import { cookies } from "next/headers";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db/client";
import { apiUser, checkPassword, COOKIE, currentUser, makeToken, requireDeal, requireTeam } from "@/server/auth";
import { UserError } from "@/server/util";
import { audit } from "@/server/ai/client";
import * as ws from "@/server/modules/workspace";
import * as flow from "@/server/modules/dealflow";
import { saveProfile } from "@/server/modules/thesis";
import { getAnalysis } from "@/server/modules/analysis";
import { lpSynthesis, validateMappings, companyView } from "@/server/modules/portfolio";
import { addEvent, removeEvent, type EventInput } from "@/server/modules/news";
import { assignEmail, ignoreEmail, reopenEmail, routeEmail, syncEmails } from "@/server/connectors/email";
import { addMeetingNote, type MeetingNote } from "@/server/connectors/meetings";
import type { MemoSectionKey } from "@/lib/schemas";
import * as account from "@/server/modules/account";
import * as memory from "@/server/modules/memory";
import * as questions from "@/server/modules/questions";
import * as documents from "@/server/modules/documents";
import { saveMailbox } from "@/server/modules/mailbox";

export type Result<T = unknown> = { ok: true; data?: T } | { ok: false; error: string };

async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    console.error("[worms] action en échec :", e);
    return { ok: false, error: "Une erreur inattendue s'est produite. Elle est consignée ; réessayez dans un instant." };
  }
}
async function dealBySlug(slug: string) {
  const user = await apiUser();
  const db = await getDb();
  const [d] = await db.select().from(schema.deals).where(eq(schema.deals.slug, slug));
  if (!d) throw new UserError("Ce dossier n'existe pas ou ne vous est pas ouvert.", 404);
  return { user, deal: await requireDeal(user, d.id) };
}
const refresh = (slug: string) => {
  revalidatePath(`/deals/${slug}`, "layout");
  revalidatePath("/memoire", "layout");
  revalidatePath("/today");
  revalidatePath("/");
};

export async function login(_: unknown, form: FormData): Promise<{ error?: string }> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const db = await getDb();
  const [u] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (!u || !checkPassword(password, u.passwordHash)) return { error: "Adresse ou mot de passe incorrect." };
  (await cookies()).set(COOKIE, makeToken(u.id), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 14 * 86400, secure: process.env.WORMS_SECURE_COOKIE === "1" });
  await audit("session.ouverture", { role: u.role }, { userId: u.id });
  // La langue : celle choisie sur l'appareil rejoint le profil ; sans choix, l'appareil prend celle du profil.
  const jar = await cookies();
  const chosen = jar.get(LOCALE_COOKIE)?.value;
  const prefs = await account.prefsOf(u.id);
  if (isLocale(chosen)) await account.setLang(u, chosen);
  else jar.set(LOCALE_COOKIE, prefs.lang, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  redirect(prefs.home);
}
export async function logout() {
  (await cookies()).delete(COOKIE);
  redirect("/login");
}
export async function setTheme(theme: "light" | "dark" | "auto") {
  (await cookies()).set("worms_theme", theme, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
}
/** La langue de l'interface, retenue sur l'appareil. */
export async function setLocale(locale: "fr" | "en") {
  const l = locale === "en" ? "en" : "fr";
  (await cookies()).set(LOCALE_COOKIE, l, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  // Connecté, le choix rejoint aussi le profil : les dates suivent la même langue.
  const u = await currentUser();
  if (u) await account.setLang(u, l);
}

export const saveMemoSection = async (slug: string, key: MemoSectionKey, text: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await ws.saveMemoSection(deal.id, user, key, text);
    refresh(slug);
  });
export const regenerateMemoSection = async (slug: string, key: MemoSectionKey) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    const r = await ws.regenerateMemoSection(deal.id, user, key);
    refresh(slug);
    return r;
  });

/** Validation explicite avant export (humain dans la boucle). */
export const approveExport = async (slug: string, kind: "memo" | "lp_synthesis" | "data_request") =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    let subject: string;
    if (kind === "memo") {
      const a = await getAnalysis(deal.id);
      if (!a) throw new UserError("Aucune analyse à valider.");
      subject = a.version.id;
    } else {
      const v = await companyView(deal.id);
      subject = `${deal.id}:${v?.periods[v.periods.length - 1] ?? ""}`;
    }
    await (await import("@/server/modules/rights")).requireRight(user, "exporter");
    await ws.approve(deal.id, user.id, kind, subject);
    refresh(slug);
    revalidatePath("/portfolio", "layout");
  });export const addTask = async (slug: string, input: Parameters<typeof ws.addTask>[2]) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await ws.addTask(deal.id, user.id, input);
    refresh(slug);
  });
export const toggleTask = async (slug: string, taskId: string) =>
  run(async () => {
    const { deal } = await dealBySlug(slug);
    await ws.toggleTask(deal.id, taskId);
    refresh(slug);
  });
export const runDeepDive = async (slug: string, target: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    const r = await ws.deepDive(deal.id, user.id, target);
    refresh(slug);
    return r;
  });
/* ------------------------------ Dealflow --------------------------- */

/** Fait avancer (ou reculer) un dossier d'une étape à l'autre ; rouvre un dossier rejeté. */
export const setStage = async (slug: string, stage: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await flow.moveDeal(deal, user, stage);
    refresh(slug);
  });
export const rejectDeal = async (slug: string, reason: string, revisit: { condition?: string; followUpAt?: string | null } = {}) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await flow.rejectDeal(deal, user, reason, revisit);
    refresh(slug);
  });
export const followDeal = async (slug: string, input: { note?: string; condition?: string; followUpAt?: string | null }) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await flow.followDeal(deal, user, input);
    refresh(slug);
  });
export const postponeDeal = async (slug: string, input: { until: string; reason?: string; note?: string }) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await flow.postponeDeal(deal, user, input);
    refresh(slug);
  });
export const staffDeal = async (slug: string, userId: string, on: boolean) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await flow.setStaff(deal, userId, on, user);
    refresh(slug);
  });
export const postMessage = async (slug: string, text: string, ref: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await flow.postMessage(deal, user, text, ref);
    refresh(slug);
  });

export const saveThesis = async (profile: unknown) =>
  run(async () => {
    const user = requireTeam(await apiUser());
    await saveProfile(profile);
    await audit("these.modifiee", {}, { userId: user.id });
    revalidatePath("/", "layout");
  });

/* ------------------------- Boîte de réception ---------------------- */

export const syncInbox = async () =>
  run(async () => {
    requireTeam(await apiUser());
    const r = await syncEmails();
    revalidatePath("/inbox");
    revalidatePath("/", "layout");
    return r;
  });
/** Met un email dans la boucle : ses pièces jointes rejoignent le deal proposé (ou un nouveau dossier). */
export const putEmailInLoop = async (emailId: string, dealId: string | null) =>
  run(async () => {
    const user = requireTeam(await apiUser());
    if (dealId) await requireDeal(user, dealId);
    const r = await routeEmail(emailId, user, dealId);
    revalidatePath("/", "layout");
    return r;
  });
export const dismissEmail = async (emailId: string) =>
  run(async () => {
    await ignoreEmail(emailId, requireTeam(await apiUser()));
    revalidatePath("/", "layout");
  });

/** Valide la sortie de la liste des sociétés filtrée : la personne voit combien de sociétés sortent. */
export const approveMemoryExport = async (params: string) =>
  run(async () => {
    const user = requireTeam(await apiUser());
    const { memoryExport } = await import("@/server/modules/memory");
    const x = await memoryExport(user, params);
    if (x.count === 0) throw new UserError("Aucune société à exporter avec ces filtres.");
    await (await import("@/server/modules/rights")).requireRight(user, "exporter");
    await ws.approve(null, user.id, "memoire_export", x.subject);
    return { count: x.count };
  });

export const assignEmailAction = async (emailId: string, to: string | null) =>
  run(async () => {
    await assignEmail(emailId, requireTeam(await apiUser()), to);
    revalidatePath("/", "layout");
  });

export const reopenEmailAction = async (emailId: string) =>
  run(async () => {
    requireTeam(await apiUser());
    await reopenEmail(emailId);
    revalidatePath("/", "layout");
  });

/** Ignore un expéditeur pour soi (Paramètres du compte) : ses emails quittent ma boîte. */
export const ignoreSenderAction = async (sender: string) =>
  run(async () => {
    const user = await apiUser();
    const cur = await account.prefsOf(user.id);
    await account.updatePrefs(user, { ignored: [...cur.ignored, sender] });
    revalidatePath("/", "layout");
  });

/* --------------------------- Notes de réunion ---------------------- */

export const saveMeetingNote = async (slug: string, note: MeetingNote) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    const r = await addMeetingNote(user, deal.id, note);
    refresh(slug);
    return r;
  });

/* ------------------------- Analyse initiale ------------------------ */

export const launchAnalysis = async (slug: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    const { startAnalysis } = await import("@/server/modules/deals");
    return startAnalysis(user, deal.id);
  });

/* --------------------------- Messagerie --------------------------- */

export const openChat = async (kind: "direct" | "group", userIds: string[], name: string) =>
  run(async () => {
    const user = await apiUser();
    const { openConversation } = await import("@/server/modules/messages");
    const id = await openConversation(user, kind, userIds, name);
    revalidatePath("/messages", "layout");
    return { id };
  });

/* ----------------------------- Véhicules ----------------------------- */

export const setVehicle = async (slug: string, key: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    const { setDealVehicle } = await import("@/server/modules/vehicles");
    await setDealVehicle(user, deal.id, key);
    refresh(slug);
    revalidatePath("/fund", "layout");
  });

/* ------------------------------- Logo ------------------------------- */

export const fetchLogo = async (slug: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    const { refreshLogo } = await import("@/server/modules/logo");
    const url = await refreshLogo(deal.id, user.id);
    revalidatePath("/", "layout");
    return { url };
  });

export const removeLogo = async (slug: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    const { clearLogo } = await import("@/server/modules/logo");
    await clearLogo(deal.id, user.id);
    revalidatePath("/", "layout");
  });

/* ------------------------------ Compte ------------------------------ */
export const saveTeamAction = async (input: { id?: string; name: string; members: string[] }) =>
  run(async () => {
    const id = await (await import("@/server/modules/teams")).saveTeam(await apiUser(), input);
    revalidatePath("/fund/team", "layout");
    return { id };
  });

export const deleteTeamAction = async (id: string) =>
  run(async () => {
    await (await import("@/server/modules/teams")).deleteTeam(await apiUser(), id);
    revalidatePath("/fund/team", "layout");
  });

export const renameFundAction = async (name: string) =>
  run(async () => {
    await (await import("@/server/modules/vehicles")).renameFund(await apiUser(), name);
    revalidatePath("/", "layout");
  });

export const saveMyProfile = async (input: { name: string; title: string; lang?: "fr" | "en"; tz?: string }) =>
  run(async () => {
    await account.updateProfile(await apiUser(), input);
    revalidatePath("/", "layout");
  });
export const savePrefs = async (patch: Partial<account.Prefs>) =>
  run(async () => {
    const p = await account.updatePrefs(await apiUser(), patch);
    revalidatePath("/", "layout");
    return p;
  });
export const changeMyPassword = async (current: string, next: string, confirm: string) =>
  run(async () => account.changePassword(await apiUser(), current, next, confirm));

/* ------------------------------ Véhicules ------------------------------ */
export const createVehicleAction = async (input: import("@/server/modules/vehicles").VehicleInput) =>
  run(async () => {
    const { createVehicle } = await import("@/server/modules/vehicles");
    const key = await createVehicle(await apiUser(), input);
    revalidatePath("/fund", "layout");
    return { key };
  });
export const updateVehicleAction = async (key: string, input: import("@/server/modules/vehicles").VehicleInput) =>
  run(async () => {
    const { updateVehicle } = await import("@/server/modules/vehicles");
    await updateVehicle(await apiUser(), key, input);
    revalidatePath("/fund", "layout");
  });
export const saveVehicleThesis = async (key: string, thesis: import("@/server/modules/vehicles").Thesis, publish: boolean) =>
  run(async () => {
    const { updateThesis } = await import("@/server/modules/vehicles");
    await updateThesis(await apiUser(), key, thesis, publish);
    revalidatePath("/fund", "layout");
    revalidatePath("/", "layout");
  });
export const setVehicleStatusAction = async (key: string, status: import("@/server/modules/vehicles").VehicleStatus) =>
  run(async () => {
    const { setVehicleStatus } = await import("@/server/modules/vehicles");
    await setVehicleStatus(await apiUser(), key, status);
    revalidatePath("/fund", "layout");
  });

export const setTicket = async (slug: string, ticket: number | null) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    const { setDealTicket } = await import("@/server/modules/deals");
    await setDealTicket(user, deal.id, ticket);
    refresh(slug);
  });

/* --------------------------- Mémoire du fonds -------------------------- */

export const setRevisitAction = async (slug: string, input: { condition?: string; followUpAt?: string | null; note?: string }) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await memory.setRevisit(deal, user, input);
    refresh(slug);
  });
export const setTagsAction = async (slug: string, tags: string[]) =>
  run(async () => {
    const { deal } = await dealBySlug(slug);
    await memory.setTags(deal, tags);
    refresh(slug);
  });
export const addCompanyNote = async (slug: string, text: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await memory.addNote(user, { dealId: deal.id }, text);
    refresh(slug);
  });
/* Notes d'un dossier : panneau latéral, rangées en dossiers. */
export const listDealNotes = async (slug: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    return memory.dealNotes(user, deal.id);
  });
export const saveDealNote = async (slug: string, input: { id?: string; text: string; folder?: string }) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    if (input.id) await memory.updateNote(user, deal.id, input.id, input);
    else await memory.addNote(user, { dealId: deal.id }, input.text, input.folder);
    refresh(slug);
    return memory.dealNotes(user, deal.id);
  });
export const removeDealNote = async (slug: string, id: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await memory.deleteNote(user, deal.id, id);
    refresh(slug);
    return memory.dealNotes(user, deal.id);
  });
export const addCompanyPerson = async (slug: string, input: { name: string; role?: string; founder?: boolean }) =>
  run(async () => {
    const { deal } = await dealBySlug(slug);
    await memory.addPerson(deal, input);
    refresh(slug);
  });
/** Fiche personne : on n'écrit que sur une personne dont une société est ouverte. */
async function personFor(personId: string) {
  const user = await apiUser();
  if (!(await memory.personRecord(user, personId))) throw new UserError("Cette personne n'existe pas ou ne vous est pas ouverte.", 404);
  return user;
}
export const addPersonNote = async (personId: string, text: string) =>
  run(async () => {
    await memory.addNote(await personFor(personId), { personId }, text);
    revalidatePath("/memoire", "layout");
  });
export const setKnownByAction = async (personId: string, how: string, on: boolean) =>
  run(async () => {
    await memory.setKnownBy(await personFor(personId), personId, how, on);
    revalidatePath("/memoire", "layout");
  });
export const postOpinion = async (slug: string, text: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await flow.postMessage(deal, user, text, "decision");
    refresh(slug);
  });

/* ------------------------------ Questions ------------------------------ */

export const addQuestionAction = async (slug: string, input: { text: string; kind?: string; importance?: string; reason?: string }) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await questions.addQuestion(user, deal.id, input);
    refresh(slug);
  });
export const updateQuestionAction = async (slug: string, id: string, patch: { importance?: string; kind?: string; reason?: string }) =>
  run(async () => {
    const { deal } = await dealBySlug(slug);
    await questions.updateQuestion(deal.id, id, patch);
    refresh(slug);
  });
export const reorderQuestionsAction = async (slug: string, ids: string[]) =>
  run(async () => {
    const { deal } = await dealBySlug(slug);
    await questions.reorderQuestions(deal.id, ids);
    refresh(slug);
  });
export const composeQuestionsAction = async (slug: string, ids: string[]) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    const m = await questions.composeMessage(user, deal.id, ids);
    refresh(slug);
    return m;
  });
export const archiveQuestionAction = async (slug: string, id: string, answer: { text?: string; source?: { docId: string; page: number; passage: string } | null }) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await questions.archiveQuestion(user, deal.id, id, answer);
    refresh(slug);
  });
export const reopenQuestionAction = async (slug: string, id: string) =>
  run(async () => {
    const { deal } = await dealBySlug(slug);
    await questions.reopenQuestion(deal.id, id);
    refresh(slug);
  });

/* ------------------------------ Documents ------------------------------ */

export const moveDocumentsAction = async (slug: string, ids: string[], folder: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await documents.moveDocuments(user, deal.id, ids, folder);
    refresh(slug);
  });
export const quarantineDocumentsAction = async (slug: string, ids: string[], reason: string | null) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await documents.setQuarantine(user, deal.id, ids, reason);
    refresh(slug);
  });

/* ------------------------------ Connecteurs ------------------------------ */

export const saveMailboxAction = async (input: { provider: string; address: string; folder: string; read: { decks: boolean; links: boolean; body: boolean } }) =>
  run(async () => {
    await saveMailbox(requireTeam(await apiUser()), input);
    revalidatePath("/settings", "layout");
  });

/* ------------------------------ Portefeuille ------------------------------ */

export const validateReportMapping = async (slug: string, reportId: string, decisions: { labelKey: string; kpi: string; multiplier: number }[]) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    const r = await validateMappings(deal.id, reportId, decisions, user.id);
    revalidatePath("/portfolio", "layout");
    return r;
  });
export const regenerateLp = async (slug: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await lpSynthesis(deal.id, user.id, true);
    revalidatePath("/portfolio", "layout");
  });
export const saveCompanyEvent = async (slug: string, input: EventInput) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    const r = await addEvent(user, deal.id, input);
    revalidatePath("/portfolio", "layout");
    revalidatePath("/today");
    return r;
  });
export const deleteCompanyEvent = async (slug: string, eventId: string) =>
  run(async () => {
    const { user, deal } = await dealBySlug(slug);
    await removeEvent(user, deal.id, eventId);
    revalidatePath("/portfolio", "layout");
    revalidatePath("/today");
  });

/* ---------------------------- Notifications ------------------------ */
export const loadNotifications = async () =>
  run(async () => {
    const { notifications } = await import("@/server/modules/notifications");
    return notifications(requireTeam(await apiUser()));
  });
export const markNotificationsSeen = async () =>
  run(async () => {
    const { markSeen } = await import("@/server/modules/notifications");
    await markSeen(requireTeam(await apiUser()));
  });

/* -------------------------- Équipe et droits ----------------------- */
export const setRightAction = async (right: string, role: string, on: boolean) =>
  run(async () => {
    const r = await import("@/server/modules/rights");
    const next = await r.setRight(await apiUser(), right as never, role as never, on);
    revalidatePath("/fund", "layout");
    return next;
  });
export const inviteMemberAction = async (input: { name: string; email: string; role: string; title?: string }) =>
  run(async () => {
    const r = await import("@/server/modules/rights");
    const out = await r.inviteMember(await apiUser(), input);
    revalidatePath("/fund", "layout");
    return out;
  });
