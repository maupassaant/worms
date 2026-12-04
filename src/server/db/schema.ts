/**
 * Modèle de données Worms (Postgres + pgvector, via Drizzle).
 * Les sorties IA sont stockées en JSONB : elles ont déjà été validées par les
 * schémas Zod de src/lib/schemas.ts avant d'arriver ici.
 */
import { boolean, doublePrecision, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, vector } from "drizzle-orm/pg-core";

const id = () => text("id").primaryKey();
const at = (name = "created_at") => timestamp(name, { withTimezone: true }).notNull().defaultNow();

export const EMBEDDING_DIMS = 512;

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").notNull(), // analyste | associate | partner | impact | invite
  title: text("title").notNull(),
  passwordHash: text("password_hash").notNull(),
  /** Préférences du compte (page d'accueil, Aujourd'hui, pastille des messages, expéditeurs ignorés). */
  prefs: jsonb("prefs").$type<Record<string, unknown>>().notNull().default({}),
  /** Photo de profil, servie par /api/avatars/<id> ; vide : initiales. */
  avatarUrl: text("avatar_url").notNull().default(""),
  createdAt: at(),
});

export const deals = pgTable("deals", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  legalName: text("legal_name").notNull().default(""),
  tagline: text("tagline").notNull().default(""),
  theme: text("theme").notNull().default(""),
  country: text("country").notNull().default(""),
  city: text("city").notNull().default(""),
  foundedYear: integer("founded_year"),
  website: text("website").notNull().default(""),
  /** Logo de la société (URL ou chemin servi). Vide : un monogramme tient la place. */
  logoUrl: text("logo_url").notNull().default(""),
  notes: text("notes").notNull().default(""),
  stage: text("stage").notNull().default("screening"),
  roundName: text("round_name").notNull().default(""),
  roundAmountMeur: doublePrecision("round_amount_meur"),
  preMoneyMeur: doublePrecision("pre_money_meur"),
  /** Ticket envisagé par le fonds dans le tour, en M€ (renseigné par l'équipe). */
  ticketMeur: doublePrecision("ticket_meur"),
  ownerId: text("owner_id").references(() => users.id),
  /** Clé du jeu de données précalculé (mode démo), ou null pour un dossier analysé en direct. */
  demoSlug: text("demo_slug"),
  currentVersion: integer("current_version").notNull().default(0),
  /** Depuis quand le dossier est à son étape actuelle (durée par étape dans le dealflow). */
  stageSince: timestamp("stage_since", { withTimezone: true }).notNull().defaultNow(),
  /** Base des rejets : motif et auteur du rejet. */
  rejectReason: text("reject_reason").notNull().default(""),
  rejectedBy: text("rejected_by"),
  /** D'où vient le dossier (email, réseau, entrant…). */
  origin: text("origin").notNull().default(""),
  /** Véhicule pressenti pour investir (config/fund.json). Vide : non attribué. */
  vehicleKey: text("vehicle_key").notNull().default(""),
  createdAt: at(),
  updatedAt: at("updated_at"),
});

/** Cloisonnement : un utilisateur ne voit que les deals dont il est membre. */
export const dealMembers = pgTable("deal_members", { dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }), userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }) }, (t) => [primaryKey({ columns: [t.dealId, t.userId] }), index("deal_members_user_idx").on(t.userId)]);

/** Staffing : qui travaille sur le dossier. La discussion du dossier leur est réservée. */
/** Équipes internes au fonds (« Space & Defense », « Climat »…) : un nom et des membres. */
export const teams = pgTable("teams", { id: id(), name: text("name").notNull(), createdBy: text("created_by"), createdAt: at() });
export const teamMembers = pgTable("team_members", { teamId: text("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }), userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }) }, (t) => [primaryKey({ columns: [t.teamId, t.userId] }), index("team_members_user_idx").on(t.userId)]);

export const dealStaff = pgTable("deal_staff", { dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }), userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }), createdAt: at() }, (t) => [primaryKey({ columns: [t.dealId, t.userId] })]);

export const documents = pgTable(
  "documents",
  {
    id: id(),
    dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    filename: text("filename").notNull(),
    title: text("title").notNull(),
    category: text("category").notNull().default("autre"),
    format: text("format").notNull(),
    period: text("period"),
    sha256: text("sha256").notNull(),
    pages: integer("pages").notNull().default(0),
    sizeBytes: integer("size_bytes").notNull().default(0),
    storagePath: text("storage_path").notNull(),
    status: text("status").notNull().default("queued"), // queued | indexed | failed
    error: text("error"),
    /** D'où vient la pièce : startup, fonds (équipe), ia (produite par Worms), tiers (expert, registre, presse). */
    provenance: text("provenance").notNull().default("startup"),
    /** Dossier thématique de la data room (finance, juridique, produit…). Vide : rangé d'après la catégorie. */
    folder: text("folder").notNull().default(""),
    /** Quarantaine : la pièce reste hors de l'analyse tant qu'une personne ne l'a pas relâchée. */
    quarantine: text("quarantine").notNull().default(""),
    uploadedBy: text("uploaded_by").references(() => users.id),
    createdAt: at(),
  },
  (t) => [index("documents_deal_idx").on(t.dealId)],
);

export const chunks = pgTable(
  "chunks",
  {
    id: id(),
    documentId: text("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
    dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }),
    page: integer("page").notNull(),
    ord: integer("ord").notNull(),
    label: text("label").notNull(),
    text: text("text").notNull(),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMS }),
  },
  (t) => [index("chunks_deal_idx").on(t.dealId), index("chunks_doc_idx").on(t.documentId)],
);

/** Une version = un état complet de l'analyse, figé à chaque nouveau document. */
export const versions = pgTable(
  "versions",
  {
    id: id(),
    dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    label: text("label").notNull(),
    trigger: text("trigger").notNull(),
    documentKeys: jsonb("document_keys").$type<string[]>().notNull(),
    variantId: text("variant_id"),
    mode: text("mode").notNull(), // demo | live | pending
    change: jsonb("change").$type<unknown>(),
    diff: jsonb("diff").$type<unknown>(),
    createdBy: text("created_by").references(() => users.id),
    createdAt: at(),
  },
  (t) => [uniqueIndex("versions_deal_number").on(t.dealId, t.number)],
);

const versioned = {
  id: id(),
  dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }),
  versionId: text("version_id").notNull().references(() => versions.id, { onDelete: "cascade" }),
  createdAt: at(),
};

export const extractions = pgTable("extractions", { ...versioned, oneLiner: text("one_liner").notNull(), fiche: jsonb("fiche").$type<unknown>().notNull(), redFlags: jsonb("red_flags").$type<unknown>().notNull(), questions: jsonb("questions").$type<unknown>().notNull(), brief: jsonb("brief").$type<unknown>() });
export const memos = pgTable("memos", { ...versioned, sections: jsonb("sections").$type<unknown>().notNull(), overrides: jsonb("overrides").$type<unknown>() });
export const claims = pgTable("claims", { ...versioned, claimId: text("claim_id").notNull(), claim: text("claim").notNull(), category: text("category").notNull(), deckSource: jsonb("deck_source").$type<unknown>(), status: text("status").notNull(), explanation: text("explanation").notNull(), external: jsonb("external").$type<unknown>().notNull() });


/** Humain dans la boucle : aucune sortie n'est exportée sans une ligne ici. */
export const approvals = pgTable("approvals", {
  id: id(),
  dealId: text("deal_id").references(() => deals.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // memo | lp_synthesis | data_request
  subject: text("subject").notNull(), // identifiant de l'objet approuvé (version, société+période)
  userId: text("user_id").notNull().references(() => users.id),
  createdAt: at(),
}, (t) => [index("approvals_deal_kind_idx").on(t.dealId, t.kind)]);

export const qaMessages = pgTable("qa_messages", {
  id: id(),
  dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }),
  userId: text("user_id").references(() => users.id),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  answerable: boolean("answerable").notNull(),
  sources: jsonb("sources").$type<unknown>().notNull(),
  mode: text("mode").notNull(), // cache | live | extractive
  latencyMs: integer("latency_ms").notNull().default(0),
  createdAt: at(),
});

export const externalSources = pgTable("external_sources", { id: id(), dealSlug: text("deal_slug").notNull(), sourceId: text("source_id").notNull(), title: text("title").notNull(), publisher: text("publisher").notNull(), kind: text("kind").notNull(), date: text("date").notNull(), body: jsonb("body").$type<string[]>().notNull() });

export const deepDives = pgTable("deep_dives", { id: id(), dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }), target: text("target").notNull(), targetLabel: text("target_label").notNull().default(""), conclusion: text("conclusion").notNull(), blocks: jsonb("blocks").$type<unknown>().notNull(), nextSteps: jsonb("next_steps").$type<string[]>().notNull(), mode: text("mode").notNull(), userId: text("user_id").references(() => users.id), createdAt: at() });

export const comments = pgTable("comments", { id: id(), dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }), target: text("target").notNull(), userId: text("user_id").notNull().references(() => users.id), text: text("text").notNull(), createdAt: at() }, (t) => [index("comments_deal_idx").on(t.dealId)]);
export const tasks = pgTable("tasks", { id: id(), dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }), target: text("target"), title: text("title").notNull(), assigneeId: text("assignee_id").references(() => users.id), dueDate: text("due_date"), done: boolean("done").notNull().default(false), createdBy: text("created_by").references(() => users.id), createdAt: at() }, (t) => [index("tasks_deal_idx").on(t.dealId)]);


/** Véhicules du fonds : créés dans Worms, chacun avec sa thèse (mandat) et son état de publication. */
export const vehicles = pgTable("vehicles", {
  key: text("key").primaryKey(),
  name: text("name").notNull(),
  vintage: integer("vintage"),
  currency: text("currency").notNull().default("EUR"),
  status: text("status").notNull().default("actif"), // actif | levee | historique
  committedM: doublePrecision("committed_m"),
  period: text("period").notNull().default(""),
  thesis: jsonb("thesis").$type<{ stages: string[]; ticketMin: number | null; ticketMax: number | null; geographies: string[]; sectors: string[] }>().notNull().default({ stages: [], ticketMin: null, ticketMax: null, geographies: [], sectors: [] }),
  thesisPublished: boolean("thesis_published").notNull().default(false),
  sourceUrl: text("source_url").notNull().default(""),
  sourceLabel: text("source_label").notNull().default(""),
  createdBy: text("created_by"),
  createdAt: at(),
  updatedAt: at("updated_at"),
});

export const vehicleHoldings = pgTable(
  "vehicle_holdings",
  { id: id(), dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }), vehicleKey: text("vehicle_key").notNull(), investedMeur: doublePrecision("invested_meur").notNull(), ownershipPct: doublePrecision("ownership_pct"), date: text("date").notNull(), createdAt: at() },
  (t) => [index("vehicle_holdings_deal_idx").on(t.dealId)],
);





/** Journal d'audit : chaque génération IA et chaque action sensible (validation, export). */
export const auditLog = pgTable("audit_log", { id: id(), at: at("at"), userId: text("user_id"), dealId: text("deal_id"), action: text("action").notNull(), detail: jsonb("detail").$type<Record<string, unknown>>().notNull() }, (t) => [index("audit_at_idx").on(t.at), index("audit_log_deal_action_idx").on(t.dealId, t.action)]);

/** Observabilité : coût et latence de chaque appel IA. */
export const aiCalls = pgTable("ai_calls", { id: id(), at: at("at"), task: text("task").notNull(), promptVersion: text("prompt_version").notNull(), model: text("model").notNull(), mode: text("mode").notNull(), inputTokens: integer("input_tokens").notNull().default(0), outputTokens: integer("output_tokens").notNull().default(0), cacheReadTokens: integer("cache_read_tokens").notNull().default(0), cacheWriteTokens: integer("cache_write_tokens").notNull().default(0), costUsd: doublePrecision("cost_usd").notNull().default(0), latencyMs: integer("latency_ms").notNull().default(0), dealId: text("deal_id"), userId: text("user_id"), ok: boolean("ok").notNull().default(true), error: text("error") });

export const jobs = pgTable("jobs", { id: id(), type: text("type").notNull(), dealId: text("deal_id"), payload: jsonb("payload").$type<Record<string, unknown>>().notNull(), status: text("status").notNull().default("queued"), steps: jsonb("steps").$type<{ key: string; label: string; status: "todo" | "doing" | "done" | "skipped"; detail?: string }[]>().notNull(), result: jsonb("result").$type<Record<string, unknown>>(), error: text("error"), createdAt: at(), updatedAt: at("updated_at") });

/**
 * Emails entrants (boîte du fonds) : c'est par là que les decks arrivent. Chaque email avec une
 * pièce jointe exploitable est proposé pour entrer dans la boucle, rattaché à un deal existant ou nouveau.
 */
export const inboundEmails = pgTable("inbound_emails", {
  id: id(),
  messageId: text("message_id").notNull().unique(),
  source: text("source").notNull(), // exemple | depot | imap
  fromName: text("from_name").notNull().default(""),
  fromEmail: text("from_email").notNull().default(""),
  subject: text("subject").notNull().default(""),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
  body: text("body").notNull().default(""),
  attachments: jsonb("attachments").$type<{ filename: string; sizeBytes: number; sha256: string; storagePath: string; supported: boolean }[]>().notNull(),
  status: text("status").notNull().default("nouveau"), // nouveau | integre | ignore
  suggestedDealId: text("suggested_deal_id"),
  suggestion: text("suggestion").notNull().default(""),
  dealId: text("deal_id"),
  handledBy: text("handled_by"),
  /** Personne de l'équipe à qui l'email est confié ; il entre dans ses priorités. */
  assignedTo: text("assigned_to"),
  createdAt: at(),
});

/**
 * Messagerie interne de la société de gestion : un canal « Général », des messages privés, des
 * groupes. Distincte de la discussion d'un dossier (réservée aux personnes staffées).
 */
export const conversations = pgTable("conversations", {
  id: id(),
  kind: text("kind").notNull(), // general | direct | group
  name: text("name").notNull().default(""),
  createdBy: text("created_by").references(() => users.id),
  createdAt: at(),
  updatedAt: at("updated_at"),
});
export const conversationMembers = pgTable(
  "conversation_members",
  { conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }), userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }), lastReadAt: timestamp("last_read_at", { withTimezone: true }), createdAt: at() },
  (t) => [primaryKey({ columns: [t.conversationId, t.userId] }), index("conversation_members_user_idx").on(t.userId)],
);
export const chatMessages = pgTable(
  "chat_messages",
  {
    id: id(),
    conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => users.id),
    text: text("text").notNull(),
    mentions: jsonb("mentions").$type<string[]>().notNull(),
    /** Le message auquel celui-ci répond, dans la même conversation. */
    replyTo: text("reply_to"),
    /** Fichiers joints, rangés dans le stockage sous chat/<conversation>/<message>/. */
    attachments: jsonb("attachments").$type<{ name: string; size: number; format: string; path: string }[]>().notNull().default([]),
    /** Dernière modification par l'auteur. */
    editedAt: timestamp("edited_at", { withTimezone: true }),
    /** Supprimé par l'auteur : le message garde sa place, sans texte ni pièce jointe. */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: at(),
  },
  (t) => [index("chat_messages_conv_idx").on(t.conversationId, t.createdAt)],
);
/** Réactions à un message : une ligne par personne et par réaction. */
export const chatReactions = pgTable(
  "chat_reactions",
  { messageId: text("message_id").notNull().references(() => chatMessages.id, { onDelete: "cascade" }), userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }), emoji: text("emoji").notNull(), createdAt: at() },
  (t) => [primaryKey({ columns: [t.messageId, t.userId, t.emoji] })],
);

export const settings = pgTable("settings", { key: text("key").primaryKey(), value: jsonb("value").$type<unknown>().notNull(), updatedAt: at("updated_at") });

/**
 * Mémoire du fonds. Une société (le dossier) et les personnes survivent aux décisions : une société
 * refusée garde son motif, sa condition pour être revue et sa date de relance.
 */
export const people = pgTable("people", { id: id(), name: text("name").notNull(), role: text("role").notNull().default(""), email: text("email").notNull().default(""), linkedin: text("linkedin").notNull().default(""), tags: jsonb("tags").$type<string[]>().notNull().default([]), createdAt: at() });
export const companyPeople = pgTable("company_people", { dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }), personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }), role: text("role").notNull().default(""), founder: boolean("founder").notNull().default(false), since: text("since").notNull().default("") }, (t) => [primaryKey({ columns: [t.dealId, t.personId] }), index("company_people_person_idx").on(t.personId)]);
/** Qui, dans l'équipe, connaît la personne, et comment. */
export const personLinks = pgTable("person_links", { personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }), userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }), how: text("how").notNull().default(""), createdAt: at() }, (t) => [primaryKey({ columns: [t.personId, t.userId] })]);
/** Décisions du fonds sur une société : investir, refuser, suivre. Une ligne par décision, jamais écrasée. */
export const decisions = pgTable("decisions", { id: id(), dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }), verdict: text("verdict").notNull(), vehicleKey: text("vehicle_key").notNull().default(""), reason: text("reason").notNull().default(""), userId: text("user_id").references(() => users.id), at: at("at") }, (t) => [index("decisions_deal_idx").on(t.dealId)]);
export const companyMemory = pgTable("company_memory", {
  dealId: text("deal_id").primaryKey().references(() => deals.id, { onDelete: "cascade" }),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  /** Condition pour revoir la société, en clair (« à 50 k€ de revenu mensuel »). */
  revisitCondition: text("revisit_condition").notNull().default(""),
  revisitBy: text("revisit_by").references(() => users.id),
  /** Date de relance (AAAA-MM-JJ). */
  followUpAt: text("follow_up_at"),
  followUpNote: text("follow_up_note").notNull().default(""),
  updatedAt: at("updated_at"),
});
/** Notes : sur une société (dossier) ou une personne. `folder` range les notes d'un dossier (Appels, Lectures…). */
export const notes = pgTable("notes", { id: id(), dealId: text("deal_id").references(() => deals.id, { onDelete: "cascade" }), personId: text("person_id").references(() => people.id, { onDelete: "cascade" }), userId: text("user_id").notNull().references(() => users.id), text: text("text").notNull(), folder: text("folder").notNull().default(""), createdAt: at(), updatedAt: timestamp("updated_at", { withTimezone: true }) }, (t) => [index("notes_deal_idx").on(t.dealId), index("notes_person_idx").on(t.personId)]);

/**
 * Questions d'un dossier : d'où elles viennent, pourquoi, leur importance, leur ordre. Une réponse
 * citée (document, page, passage) l'archive.
 */
export const questions = pgTable("questions", {
  id: id(),
  dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  origin: text("origin").notNull().default("equipe"), // analyse | equipe | appel | document
  reason: text("reason").notNull().default(""),
  importance: text("importance").notNull().default("moyenne"), // haute | moyenne | basse
  kind: text("kind").notNull().default("fondateur"), // fondateur | interne | expert
  position: integer("position").notNull().default(0),
  status: text("status").notNull().default("ouverte"), // ouverte | envoyee | archivee
  sentAt: timestamp("sent_at", { withTimezone: true }),
  /** Passages candidats repérés dans les pièces reçues, à confirmer par une personne. */
  candidates: jsonb("candidates").$type<{ docId: string; page: number; passage: string }[]>().notNull().default([]),
  answer: text("answer").notNull().default(""),
  answerSource: jsonb("answer_source").$type<{ docId: string; page: number; passage: string } | null>(),
  createdBy: text("created_by").references(() => users.id),
  createdAt: at(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
}, (t) => [index("questions_deal_idx").on(t.dealId)]);


/* Suivi de portefeuille : reportings rapprochés des indicateurs, mémoire du mapping, synthèse LP, boards et nouvelles. */

export const portfolioCompanies = pgTable("portfolio_companies", {
  id: id(),
  dealId: text("deal_id").notNull().unique().references(() => deals.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("participation"), // participation | suivi
  investedAt: text("invested_at"),
  ticketMeur: doublePrecision("ticket_meur"),
  ownershipPct: doublePrecision("ownership_pct"),
  impactKpiLabel: text("impact_kpi_label").notNull().default("KPI d'impact principal"),
  impactKpiUnit: text("impact_kpi_unit").notNull().default(""),
  plan: jsonb("plan").$type<Record<string, Record<string, number>>>().notNull(),
  covenants: jsonb("covenants").$type<unknown[]>().notNull(),
  createdAt: at(),
});

/**
 * Vie d'une société du portefeuille : boards (passés et à venir) et nouvelles (financement, équipe,
 * clients, produit, réglementaire, presse). Chaque entrée dit d'où elle vient : un email, un compte
 * rendu, un article (lien), ou la personne qui l'a saisie.
 */
export const companyEvents = pgTable(
  "company_events",
  {
    id: id(),
    dealId: text("deal_id").notNull().references(() => deals.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // board | financement | equipe | commercial | produit | reglementaire | presse | autre
    date: text("date").notNull(), // AAAA-MM-JJ
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    place: text("place").notNull().default(""),
    sourceLabel: text("source_label").notNull().default(""),
    sourceUrl: text("source_url").notNull().default(""),
    createdBy: text("created_by").references(() => users.id),
    createdAt: at(),
  },
  (t) => [index("company_events_deal_idx").on(t.dealId, t.date)],
);

export const reports = pgTable("reports", { id: id(), companyId: text("company_id").notNull().references(() => portfolioCompanies.id, { onDelete: "cascade" }), documentId: text("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }), period: text("period").notNull(), status: text("status").notNull(), rows: jsonb("rows").$type<unknown>().notNull(), createdAt: at() });

/** Mémoire du mapping : une fois validé par un humain, un libellé est reconnu aux trimestres suivants. */
export const columnMappings = pgTable(
  "column_mappings",
  { id: id(), companyId: text("company_id").notNull().references(() => portfolioCompanies.id, { onDelete: "cascade" }), labelKey: text("label_key").notNull(), sourceLabel: text("source_label").notNull(), kpi: text("kpi").notNull(), multiplier: doublePrecision("multiplier").notNull().default(1), confidence: text("confidence").notNull(), origin: text("origin").notNull(), reason: text("reason").notNull().default(""), validatedBy: text("validated_by").references(() => users.id), validatedAt: timestamp("validated_at", { withTimezone: true }), createdAt: at() },
  (t) => [uniqueIndex("mappings_company_label").on(t.companyId, t.labelKey)],
);

export const portfolioKpis = pgTable(
  "portfolio_kpis",
  { id: id(), companyId: text("company_id").notNull().references(() => portfolioCompanies.id, { onDelete: "cascade" }), period: text("period").notNull(), kpi: text("kpi").notNull(), value: doublePrecision("value").notNull(), budget: doublePrecision("budget"), sourceLabel: text("source_label").notNull(), reportId: text("report_id").references(() => reports.id, { onDelete: "cascade" }), source: jsonb("source").$type<unknown>(), createdAt: at() },
  (t) => [uniqueIndex("kpis_company_period_kpi").on(t.companyId, t.period, t.kpi)],
);

export const lpSyntheses = pgTable("lp_syntheses", { id: id(), companyId: text("company_id").references(() => portfolioCompanies.id, { onDelete: "cascade" }), period: text("period").notNull(), blocks: jsonb("blocks").$type<unknown>().notNull(), mode: text("mode").notNull(), createdAt: at() });
