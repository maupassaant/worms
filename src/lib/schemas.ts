/**
 * Schémas des sorties IA (Zod). Ils servent trois fois :
 *  1. contraindre le modèle (sorties structurées de l'API Anthropic) ;
 *  2. valider le cache du mode démo au moment où il est construit ;
 *  3. typer l'interface.
 * Une sortie qui ne passe pas le schéma n'entre jamais en base.
 */
import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Source : le passage exact qui fonde une affirmation                 */
/* ------------------------------------------------------------------ */

/** Ce que le modèle renvoie : un document, une page, une citation mot pour mot. */
export const SourceRef = z.object({
  doc: z.string().describe("Identifiant du document tel que fourni dans la liste des documents (ex. D1)."),
  page: z.number().int().describe("Numéro de page, de slide ou de feuille (commence à 1)."),
  quote: z
    .string()
    .describe("Passage copié mot pour mot depuis la page citée, 25 mots maximum. Vide si la donnée ne figure que dans une image."),
  visual: z.boolean().describe("true si la donnée est lue dans un graphique ou une image, sans texte sélectionnable."),
});
export type SourceRef = z.infer<typeof SourceRef>;

/** Source résolue et contrôlée par le serveur (jamais par le modèle). */
export const Source = z.object({
  documentId: z.string(),
  docName: z.string(),
  page: z.number().int(),
  quote: z.string(),
  kind: z.enum(["text", "visual"]),
  /** true : la citation a été retrouvée mot pour mot dans la page. */
  verified: z.boolean(),
});
export type Source = z.infer<typeof Source>;

/* ------------------------------------------------------------------ */
/* 6.1 Screening                                                       */
/* ------------------------------------------------------------------ */

export const FICHE_FIELDS = [
  { key: "problem", label: "Problème", group: "Proposition" },
  { key: "solution", label: "Solution", group: "Proposition" },
  { key: "thesis", label: "Thèse", group: "Proposition" },
  { key: "market", label: "Marché", group: "Proposition" },
  { key: "moat", label: "Technologie et moat", group: "Proposition" },
  { key: "edge", label: "Différenciation", group: "Proposition" },
  { key: "business_model", label: "Business model", group: "Proposition" },
  { key: "customers", label: "Clients", group: "Proposition" },
  { key: "arr", label: "ARR", group: "Métriques" },
  { key: "growth", label: "Croissance annuelle", group: "Métriques" },
  { key: "gross_margin", label: "Marge brute", group: "Métriques" },
  { key: "nrr", label: "Rétention nette (NRR)", group: "Métriques" },
  { key: "burn", label: "Burn mensuel", group: "Métriques" },
  { key: "runway", label: "Runway", group: "Métriques" },
  { key: "headcount", label: "Effectif", group: "Métriques" },
  { key: "team", label: "Équipe dirigeante", group: "Société" },
  { key: "funding_history", label: "Historique de levées", group: "Société" },
  { key: "stage", label: "Stade et tour visé", group: "Société" },
  { key: "geography", label: "Géographie", group: "Société" },
  { key: "impact_claim", label: "Promesse d'impact", group: "Société" },
] as const;
export type FicheKey = (typeof FICHE_FIELDS)[number]["key"];
export const FICHE_KEYS = FICHE_FIELDS.map((f) => f.key) as [FicheKey, ...FicheKey[]];

export const FicheFieldOut = z.object({
  key: z.enum(FICHE_KEYS),
  value: z
    .string()
    .describe("Valeur synthétique, factuelle. Chaîne vide si l'information est absente des documents : ne jamais inventer."),
  detail: z.string().describe("Une phrase de contexte (période, périmètre, définition utilisée). Peut être vide."),
  sources: z.array(SourceRef),
});

export const RedFlagOut = z.object({
  id: z.string(),
  severity: z.enum(["critique", "majeur", "mineur"]),
  category: z.enum(["incoherence_chiffres", "metrique_manquante", "impact_declaratif", "gouvernance", "marche", "juridique"]),
  title: z.string(),
  detail: z.string(),
  sources: z.array(SourceRef),
});

export const FounderQuestionOut = z.object({
  rank: z.number().int(),
  question: z.string(),
  why: z.string().describe("Ce que la réponse permet de trancher."),
  topic: z.enum(["finance", "commercial", "produit", "equipe", "impact", "juridique", "marche"]),
});

export const ScreeningOut = z.object({
  company_name: z.string().describe("Nom commercial de la société."),
  theme: z.enum(["industrie", "construction", "agrifood", "environnement", "sante", "inclusion", "autre"]),
  one_liner: z.string().describe("Une phrase : ce que fait la société, pour qui."),
  fiche: z.array(FicheFieldOut),
  red_flags: z.array(RedFlagOut),
  questions: z.array(FounderQuestionOut),
});
export type ScreeningOut = z.infer<typeof ScreeningOut>;

/* Formes résolues stockées en base (sources contrôlées) */
export type FicheField = { key: FicheKey; value: string; detail: string; sources: Source[] };
export type RedFlag = Omit<z.infer<typeof RedFlagOut>, "sources"> & { sources: Source[] };
export type FounderQuestion = z.infer<typeof FounderQuestionOut>;
export type Screening = {
  company_name: string;
  theme: string;
  one_liner: string;
  fiche: FicheField[];
  red_flags: RedFlag[];
  questions: FounderQuestion[];
  /** Synthèse de l'analyse initiale ; absente des analyses antérieures à son introduction. */
  brief?: Brief | null;
};

/* ------------------------------------------------------------------ */
/* 6.1 bis Analyse initiale : la synthèse de screening                 */
/* ------------------------------------------------------------------ */

/** Une source publique trouvée par recherche : titre, éditeur, lien, date, passage. */
export const ExternalRef = z.object({ title: z.string(), publisher: z.string(), url: z.string(), date: z.string(), excerpt: z.string().describe("Passage de la source, copié mot pour mot.") });
export type ExternalRef = z.infer<typeof ExternalRef>;
const traced = { sources: z.array(SourceRef).describe("Passages des documents du dossier."), external: z.array(ExternalRef).describe("Sources publiques. Vide si l'information vient des seuls documents.") };
const FigureOut = z.object({ label: z.string(), value: z.string().describe("Valeur courte : « 614 k€ », « 4 M€ », « 50 »."), detail: z.string().describe("Périmètre, période, et « déclaré » si non recoupé."), ...traced });

export const BriefOut = z.object({
  sectors: z.array(z.string()).max(3).describe("Un à trois secteurs, en mots courants (« Climat et environnement »)."),
  stage: z.string().describe("Stade de la société : « Seed », « Série B »."),
  as_of: z.object({ period: z.string().describe("Date des chiffres les plus récents, au format AAAA-MM."), what: z.string().describe("De quels chiffres il s'agit (« chiffres du deck », « export KPI T3 2026 »).") }),
  key_figures: z.array(FigureOut).max(4).describe("Revenu, tour en cours, un chiffre clé ; jamais un chiffre absent des sources."),
  founders: z.array(z.object({ name: z.string(), role: z.string(), background: z.string().describe("Une phrase sur le parcours, sourcée."), ...traced })),
  model: z.object({ summary: z.string(), segments: z.array(z.object({ buyer: z.string(), offer: z.string(), note: z.string().describe("Ce qui est vérifié ou non (part de revenu, prix…)."), ...traced })) }),
  traction: z.object({ summary: z.string(), figures: z.array(FigureOut) }),
  equity: z.object({ figures: z.array(FigureOut), rounds: z.array(z.object({ date: z.string(), round: z.string(), amount: z.string().describe("« non publié » si le montant n'est pas public."), investors: z.string(), ...traced })) }),
  competitors: z.object({ items: z.array(z.object({ name: z.string(), website: z.string(), offer: z.string(), ...traced })), note: z.string() }),
  market: z.object({ segment: z.string(), size: z.string(), growth: z.string(), scope: z.string().describe("Ce que le chiffre couvre et ne couvre pas."), method: z.string().describe("D'où vient le chiffre : étude nommée, calcul, estimation de la société."), ...traced }),
  capital: z.object({ trend: z.enum(["hausse", "baisse", "stable", "inconnue"]), summary: z.string(), window: z.object({ title: z.string(), text: z.string() }), rounds: z.array(z.object({ company: z.string(), amount: z.string(), round: z.string(), place: z.string(), date: z.string(), investors: z.string(), ...traced })) }),
});
export type BriefOut = z.infer<typeof BriefOut>;

/** Remplace, dans la sortie du modèle, les références de documents par des sources contrôlées. */
type Resolved<T> = T extends SourceRef ? Source : T extends (infer U)[] ? Resolved<U>[] : T extends object ? { [K in keyof T]: Resolved<T[K]> } : T;
export type Brief = Resolved<BriefOut>;

/* ------------------------------------------------------------------ */
/* 6.3 Mémo IC                                                         */
/* ------------------------------------------------------------------ */

export const MEMO_SECTIONS = [
  { key: "risks", label: "Risques et mitigations" },
  { key: "summary", label: "Résumé exécutif" },
  { key: "thesis", label: "Thèse d'investissement" },
  { key: "market", label: "Marché" },
  { key: "competition", label: "Concurrence et comparables" },
  { key: "traction", label: "Traction" },
  { key: "unit_economics", label: "Unit economics" },
  { key: "team", label: "Équipe" },
  { key: "terms", label: "Termes proposés" },
  { key: "open_questions", label: "Questions ouvertes" },
] as const;
export type MemoSectionKey = (typeof MEMO_SECTIONS)[number]["key"];
export const MEMO_KEYS = MEMO_SECTIONS.map((s) => s.key) as [MemoSectionKey, ...MemoSectionKey[]];

/**
 * Un mémo est une suite de blocs. Chaque bloc porte ses sources : c'est ce qui
 * permet de vérifier que 100 % des chiffres sont tracés.
 */
export const MemoBlockOut = z.object({
  text: z.string().describe("Un paragraphe ou une puce. Factuel, chiffré, sans adjectif vide."),
  bullet: z.boolean(),
  sources: z.array(SourceRef).describe("Obligatoire dès que le bloc contient un chiffre."),
});

export const MemoSectionOut = z.object({
  key: z.enum(MEMO_KEYS),
  blocks: z.array(MemoBlockOut),
});
export const MemoOut = z.object({ sections: z.array(MemoSectionOut) });
export type MemoBlock = { text: string; bullet: boolean; sources: Source[] };
export type MemoSection = { key: MemoSectionKey; blocks: MemoBlock[] };

/* ------------------------------------------------------------------ */
/* 6.4 Q&A data room                                                   */
/* ------------------------------------------------------------------ */

export const QaOut = z.object({
  answerable: z.boolean().describe("false si les extraits fournis ne contiennent pas la réponse. Dans ce cas, ne rien déduire."),
  answer: z.string().describe("Réponse courte et chiffrée. Si answerable=false : dire que l'information n'est pas dans la data room et ce qu'il faudrait demander."),
  sources: z.array(SourceRef),
});
export type QaOut = z.infer<typeof QaOut>;

/* ------------------------------------------------------------------ */
/* 6.5 Portefeuille                                                    */
/* ------------------------------------------------------------------ */

export const KPI_CATALOG = [
  { key: "arr", label: "ARR", unit: "EUR", family: "finance", higherIsBetter: true },
  { key: "revenue", label: "Chiffre d'affaires du trimestre", unit: "EUR", family: "finance", higherIsBetter: true },
  { key: "gross_margin_pct", label: "Marge brute", unit: "%", family: "finance", higherIsBetter: true },
  { key: "ebitda", label: "EBITDA du trimestre", unit: "EUR", family: "finance", higherIsBetter: true },
  { key: "cash", label: "Trésorerie", unit: "EUR", family: "finance", higherIsBetter: true },
  { key: "burn", label: "Burn mensuel moyen", unit: "EUR", family: "finance", higherIsBetter: false },
  { key: "headcount", label: "Effectif (ETP)", unit: "ETP", family: "finance", higherIsBetter: true },
  { key: "customers", label: "Clients actifs", unit: "nb", family: "finance", higherIsBetter: true },
  { key: "nrr_pct", label: "Rétention nette (NRR)", unit: "%", family: "finance", higherIsBetter: true },
  { key: "impact_primary", label: "KPI d'impact principal", unit: "libre", family: "impact", higherIsBetter: true },
  { key: "ghg_scope12", label: "Émissions scopes 1 et 2", unit: "tCO2e", family: "impact", higherIsBetter: false },
  { key: "women_mgmt_pct", label: "Femmes au management", unit: "%", family: "impact", higherIsBetter: true },
  { key: "accident_rate", label: "Taux de fréquence des accidents", unit: "taux", family: "impact", higherIsBetter: false },
] as const;
export type KpiKey = (typeof KPI_CATALOG)[number]["key"];
export const KPI_KEYS = KPI_CATALOG.map((k) => k.key) as [KpiKey, ...KpiKey[]];

export const MappingOut = z.object({
  mappings: z.array(
    z.object({
      source_label: z.string().describe("Libellé tel qu'il apparaît dans le reporting."),
      kpi: z.enum([...KPI_KEYS, "ignore"]).describe("KPI normalisé correspondant, ou 'ignore' si la ligne n'en fait pas partie."),
      multiplier: z.number().describe("Facteur pour convertir vers l'unité normalisée (ex. 1000 si le reporting est en k€, 1 sinon)."),
      confidence: z.enum(["elevee", "moyenne", "faible"]),
      reason: z.string(),
    }),
  ),
});
export type MappingOut = z.infer<typeof MappingOut>;

export const LpSynthesisOut = z.object({
  blocks: z.array(MemoBlockOut),
});

/* ------------------------------------------------------------------ */
/* 6.6 Vérification externe                                            */
/* ------------------------------------------------------------------ */

export const ClaimOut = z.object({
  id: z.string(),
  claim: z.string().describe("L'affirmation telle que formulée dans le deck."),
  category: z.enum(["finance", "clients", "equipe", "impact", "marche"]),
  deck_source: SourceRef,
  status: z.enum(["confirmee", "contredite", "non_verifiable"]),
  explanation: z.string(),
  external: z.array(
    z.object({
      title: z.string(),
      publisher: z.string(),
      url: z.string(),
      date: z.string(),
      excerpt: z.string().describe("Passage de la source externe qui confirme ou contredit."),
    }),
  ),
});
export const VerificationOut = z.object({ claims: z.array(ClaimOut) });
export type Claim = Omit<z.infer<typeof ClaimOut>, "deck_source"> & { deck_source: Source | null };

/* ------------------------------------------------------------------ */
/* 6.7 Analyse vivante                                                 */
/* ------------------------------------------------------------------ */

export const ChangeNarrativeOut = z.object({
  headline: z.string().describe("Une phrase : ce qui a changé et pourquoi (ex. « Le revenu 2025 passe de 8,2 à 7,9 M€ parce que… »)."),
  reasons: z.array(z.object({ field: z.string(), reason: z.string(), sources: z.array(SourceRef) })),
});

/* ------------------------------------------------------------------ */
/* 6.8 Creuser ce point                                                */
/* ------------------------------------------------------------------ */

export const DeepDiveOut = z.object({
  conclusion: z.string(),
  blocks: z.array(MemoBlockOut),
  next_steps: z.array(z.string()),
});
export type DeepDive = { conclusion: string; blocks: MemoBlock[]; next_steps: string[] };

/* ------------------------------------------------------------------ */
/* Libellés partagés                                                   */
/* ------------------------------------------------------------------ */

export { STAGES, BOARD_STAGES, REJECT_REASONS, POSTPONED, isWorked, hasFigure } from "./stages";
import { STAGES } from "./stages";
export type StageKey = (typeof STAGES)[number]["key"];

export const THEMES = [
  { key: "industrie", label: "Industrie" },
  { key: "construction", label: "Construction" },
  { key: "agrifood", label: "Agri-food" },
  { key: "environnement", label: "Environnement" },
  { key: "sante", label: "Santé" },
  { key: "inclusion", label: "Inclusion" },
] as const;
export type ThemeKey = (typeof THEMES)[number]["key"];

