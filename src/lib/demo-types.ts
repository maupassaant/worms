/**
 * Forme du cache du mode démo (demo/cache/<slug>.json), produit par `npm run demo:build`.
 * Identique aux sorties du pipeline IA, à ceci près que les sources pointent vers une
 * clé de document (`docKey`) et non vers un identifiant de base : la résolution se fait
 * au chargement, et la citation est re-contrôlée contre le texte réellement indexé.
 */
import type { Claim, DeepDive, FounderQuestion, KpiKey, MemoSection, Screening, Source, StageKey, ThemeKey } from "./schemas";

export type CachedSource = { docKey: string; page: number; quote: string; kind: "text" | "visual" };

/** Remplace récursivement Source par CachedSource dans un type. */
export type Cached<T> = T extends Source ? CachedSource : T extends (infer U)[] ? Cached<U>[] : T extends object ? { [K in keyof T]: Cached<T[K]> } : T;

export type CachedDoc = {
  key: string;
  filename: string;
  title: string;
  category: string;
  inbox: boolean;
  period: string | null;
  sha256: string;
  pages: number;
  /** Chemin relatif à la racine du repo. */
  path: string;
};

export type CachedVariant = {
  id: string;
  label: string;
  requires: string[];
  change: { headline: string; reasons: { field: string; reason: string; sources: CachedSource[] }[] } | null;
  screening: Cached<Screening>;
  /** Ancienne grille impact des jeux d'exemple : conservée dans le cache, plus lue par l'application. */
  memo: { sections: Cached<MemoSection>[] };
};

export type CachedQA = { id: string; question: string; answerable: boolean; answer: string; sources: CachedSource[]; must_include: string[] };

export type CachedExternalSource = { id: string; title: string; publisher: string; kind: string; date: string; body: string[] };

export type CachedClaim = Omit<Cached<Claim>, "deck_source"> & { deck_source: CachedSource };

export type CachedDeepDive = { target: string } & Cached<DeepDive>;


export type CachedPortfolio = {
  investedAt: string;
  ticketMEUR: number;
  ownershipPct: number;
  impactKpi: { label: string; unit: string };
  plan: Record<string, Partial<Record<KpiKey, number>>>;
  covenants: { kpi: KpiKey; label: string; operator: ">=" | "<="; threshold: number; unit: string }[];
  expected: Record<string, Partial<Record<KpiKey, number>>>;
  lpSynthesis: { text: string; bullet: boolean; sources: CachedSource[] }[];
};

export type CachedCompany = {
  cacheVersion: number;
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
  inboxOnly: boolean;
  round: { name: string; amountMEUR: number; preMoneyMEUR?: number };
  owner: string;
  documents: CachedDoc[];
  variants: CachedVariant[];
  qa: CachedQA[];
  externalSources: CachedExternalSource[];
  claims: CachedClaim[];
  deepDives: CachedDeepDive[];
  team: {
    comments: { target: string; by: string; text: string; daysAgo: number }[];
    tasks: { title: string; assignee: string; dueInDays: number; done?: boolean; target?: string }[];
    /** Avis de l'équipe sur la décision à prendre, en une phrase. */
    opinions: { by: string; text: string; daysAgo: number }[];
  };
  portfolio: CachedPortfolio | null;
};

export type { FounderQuestion };
