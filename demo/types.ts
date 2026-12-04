/**
 * Contrat des données de démonstration.
 *
 * Chaque société fictive est décrite par UN fichier `demo/companies/<slug>.ts`
 * qui contient à la fois :
 *   - le contenu de ses documents (deck, data room, reportings) ;
 *   - les sorties IA précalculées (screening, impact, mémo, Q&A, vérification).
 *
 * `npm run demo:build` génère les fichiers (PDF, XLSX, DOCX, PPTX) puis le cache
 * `demo/cache/<slug>.json`, en CONTRÔLANT que chaque citation existe mot pour mot
 * dans le document cité. Une citation introuvable fait échouer le build :
 * le cache ne peut donc pas contenir d'affirmation sourcée à tort.
 */
import type { FicheKey, KpiKey, MemoSectionKey, StageKey, ThemeKey } from "../src/lib/schemas";

/** Citation côté auteur : la page est retrouvée automatiquement à partir du texte. */
export type Cite = {
  /** Clé du document (champ `key` d'un DemoDoc de la même société). */
  doc: string;
  /** Passage copié mot pour mot depuis le document (une ligne, 25 mots max). */
  quote: string;
  /** À préciser seulement si le passage apparaît sur plusieurs pages. */
  page?: number;
  /** true : donnée lue dans un graphique rendu en image (pas de texte). `quote` peut alors être vide, `page` est obligatoire. */
  visual?: boolean;
};

export type Table = { headers: string[]; rows: (string | number)[][] };

export type DemoSlide = {
  title: string;
  kicker?: string;
  bullets?: string[];
  stats?: { value: string; label: string }[];
  table?: Table;
  chart?: {
    title: string;
    unit: string;
    points: { label: string; value: number }[];
    /** true : le graphique est incrusté en image, ses valeurs ne sont PAS dans le texte du PDF (cas multimodal). */
    asImage?: boolean;
  };
  note?: string;
};

export type DemoSection = { heading: string; paragraphs?: string[]; bullets?: string[]; table?: Table };

export type DocCategory = "deck" | "finance" | "juridique" | "commercial" | "impact" | "rh" | "produit" | "reporting";

type DocBase = {
  key: string;
  /** Nom de fichier, avec extension. */
  filename: string;
  title: string;
  category: DocCategory;
  /** true : le fichier n'est pas chargé au seed, il attend dans demo/inbox pour être déposé en direct. */
  inbox?: boolean;
  /** Pour les reportings : trimestre couvert, ex. "2026-T2". */
  period?: string;
  /** Émetteur et date, affichés en en-tête. */
  issuer?: string;
  date?: string;
};

export type DemoDoc =
  | (DocBase & { format: "slides-pdf"; slides: DemoSlide[] })
  | (DocBase & { format: "report-pdf"; sections: DemoSection[] })
  | (DocBase & { format: "docx"; sections: DemoSection[] })
  | (DocBase & { format: "pptx"; slides: DemoSlide[] })
  | (DocBase & { format: "xlsx"; sheets: { name: string; rows: (string | number | null)[][] }[] });

/** Bloc de texte sourcé (mémo, synthèse LP, analyse approfondie). */
export type Block = { t: string; cites?: Cite[]; bullet?: boolean };

export type DemoScreening = {
  one_liner: string;
  fiche: Partial<Record<FicheKey, { value: string; detail?: string; cites: Cite[] }>>;
  red_flags: {
    id: string;
    severity: "critique" | "majeur" | "mineur";
    category: "incoherence_chiffres" | "metrique_manquante" | "impact_declaratif" | "gouvernance" | "marche" | "juridique";
    title: string;
    detail: string;
    cites: Cite[];
  }[];
  /** Exactement 10 questions, par ordre de priorité. */
  questions: { question: string; why: string; topic: "finance" | "commercial" | "produit" | "equipe" | "impact" | "juridique" | "marche" }[];
};

export type DemoMemo = {
  sections: Partial<Record<MemoSectionKey, Block[]>>;
};

/**
 * Une variante = l'état de l'analyse pour un jeu de documents donné.
 * La variante servie est la plus exigeante dont tous les documents `requires` sont présents.
 * `extends` évite de tout réécrire : seuls les éléments fournis remplacent ceux de la variante parente
 * (fiche et critères : par clé ; sections de mémo : par clé ;
 * red_flags, questions et contradicteur : remplacés en bloc s'ils sont fournis).
 */
/** Référence à une source externe du jeu d'exemple : identifiant et passage copié mot pour mot. */
export type ExtCite = { source: string; excerpt: string };
type Traced = { cites?: Cite[]; ext?: ExtCite[] };
type Fig = { label: string; value: string; detail: string } & Traced;

/** Synthèse de l'analyse initiale, côté auteur. Voir BriefOut dans src/lib/schemas.ts. */
export type DemoBrief = {
  sectors: string[];
  stage: string;
  as_of: { period: string; what: string };
  key_figures: Fig[];
  founders: ({ name: string; role: string; background: string } & Traced)[];
  model: { summary: string; segments: ({ buyer: string; offer: string; note: string } & Traced)[] };
  traction: { summary: string; figures: Fig[] };
  equity: { figures: Fig[]; rounds: ({ date: string; round: string; amount: string; investors: string } & Traced)[] };
  competitors: { items: ({ name: string; website: string; offer: string } & Traced)[]; note: string };
  market: { segment: string; size: string; growth: string; scope: string; method: string } & Traced;
  capital: { trend: "hausse" | "baisse" | "stable" | "inconnue"; summary: string; window: { title: string; text: string }; rounds: ({ company: string; amount: string; round: string; place: string; date: string; investors: string } & Traced)[] };
};

export type DemoVariant = {
  id: string;
  label: string;
  requires: string[];
  extends?: string;
  screening?: Partial<DemoScreening> & { brief?: DemoBrief };
  memo?: DemoMemo;
  /** Explication du changement par rapport à la variante précédente (analyse vivante). */
  change?: { headline: string; reasons: { field: string; reason: string; cites?: Cite[] }[] };
};

export type DemoQA = {
  id: string;
  question: string;
  answerable: boolean;
  answer: string;
  cites: Cite[];
  /** Fragments attendus dans une bonne réponse (évaluation). Vide si answerable=false. */
  must_include: string[];
};

export type DemoExternalSource = {
  id: string;
  title: string;
  publisher: string;
  kind: "registre" | "presse" | "rapport" | "base_ouverte" | "site_tiers";
  date: string;
  /** Corps de la source fictive, affiché dans Worms avec la mention « source fictive ». */
  body: string[];
};

export type DemoClaim = {
  id: string;
  claim: string;
  category: "finance" | "clients" | "equipe" | "impact" | "marche";
  cite: Cite;
  status: "confirmee" | "contredite" | "non_verifiable";
  explanation: string;
  /** Sources externes : id d'une DemoExternalSource + passage exact de son corps. */
  external: { source: string; excerpt: string }[];
};

export type DemoDeepDive = {
  /** Cible : "flag:<id>", "impact:<id>" ou "memo:<clé de section>". */
  target: string;
  conclusion: string;
  blocks: Block[];
  next_steps: string[];
};

export type DemoRole = "analyste" | "associate" | "partner" | "impact";


export type DemoPortfolio = {
  investedAt: string;
  ticketMEUR: number;
  ownershipPct: number;
  /** Libellé et unité du KPI d'impact principal suivi (clé normalisée `impact_primary`). */
  impactKpi: { label: string; unit: string };
  /** Business plan par trimestre, ex. { "2026-T3": { arr: 26_000_000 } }. */
  plan: Record<string, Partial<Record<KpiKey, number>>>;
  /** Engagements d'impact inscrits au pacte (covenants). */
  covenants: { kpi: KpiKey; label: string; operator: ">=" | "<="; threshold: number; unit: string }[];
  /**
   * Valeurs attendues après intégration des reportings : sert de vérité terrain à l'évaluation du mapping.
   * period -> kpi -> valeur dans l'unité normalisée (EUR, %, ETP…).
   */
  expected: Record<string, Partial<Record<KpiKey, number>>>;
  /** Brouillon de synthèse LP précalculé pour le dernier trimestre intégré. */
  lpSynthesis: Block[];
};

export type CompanySpec = {
  slug: string;
  name: string;
  legalName: string;
  tagline: string;
  theme: ThemeKey;
  country: string;
  city: string;
  foundedYear: number;
  website: string;
  stage: StageKey;
  /** true : la société n'existe pas au seed ; son deck attend dans demo/inbox pour le dépôt en direct. */
  inboxOnly?: boolean;
  round: { name: string; amountMEUR: number; preMoneyMEUR?: number };
  /** Couleur d'accent du deck de la société (pas de Worms). */
  brandColor: string;
  owner: DemoRole;
  documents: DemoDoc[];
  variants: DemoVariant[];
  qa: DemoQA[];
  externalSources: DemoExternalSource[];
  claims: DemoClaim[];
  deepDives: DemoDeepDive[];
  team?: {
    comments: { target: string; by: DemoRole; text: string; daysAgo: number }[];
    tasks: { title: string; assignee: DemoRole; dueInDays: number; done?: boolean; target?: string }[];
    /** Avis de l'équipe sur la décision à prendre, en une phrase. */
    opinions: { by: DemoRole; text: string; daysAgo: number }[];
  };
  portfolio?: DemoPortfolio;
};
