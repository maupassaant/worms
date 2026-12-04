/**
 * Vocabulaire de la thèse, partagé entre le serveur et l'écran : échelle des séries, rôle dans le
 * tour, secteurs proposés. Les valeurs retenues par le fonds vivent dans config/thesis.json et en base.
 */
export const SERIES = [
  { key: "Seed", label: "Seed" },
  { key: "A", label: "Série A" },
  { key: "B", label: "Série B" },
  { key: "C", label: "Série C" },
  { key: "D", label: "Série D" },
  { key: "E", label: "Série E et plus" },
] as const;
export type SeriesKey = (typeof SERIES)[number]["key"];

export const ROLES = [
  { key: "lead", label: "Lead" },
  { key: "colead", label: "Co-lead" },
  { key: "both", label: "Les deux" },
] as const;
export type RoleKey = (typeof ROLES)[number]["key"];

/** Secteurs proposés, par famille. Le fonds peut en ajouter d'autres (profil de thèse, `extraThemes`). */
export const THEME_GROUPS = ["Climat et énergie", "Industrie et matériaux", "Technologies", "Santé", "Société", "Services et finance"] as const;
export const THEMES = [
  { key: "energie", label: "Énergie", group: "Climat et énergie" },
  { key: "stockage", label: "Stockage d'énergie", group: "Climat et énergie" },
  { key: "hydrogene", label: "Hydrogène", group: "Climat et énergie" },
  { key: "environnement", label: "Environnement", group: "Climat et énergie" },
  { key: "carbone", label: "Gestion du carbone", group: "Climat et énergie" },
  { key: "eau", label: "Eau", group: "Climat et énergie" },
  { key: "biodiversite", label: "Biodiversité et forêts", group: "Climat et énergie" },
  { key: "mobilite", label: "Mobilité", group: "Climat et énergie" },
  { key: "industrie", label: "Industrie", group: "Industrie et matériaux" },
  { key: "construction", label: "Construction", group: "Industrie et matériaux" },
  { key: "materiaux", label: "Matériaux avancés", group: "Industrie et matériaux" },
  { key: "chimie", label: "Chimie verte", group: "Industrie et matériaux" },
  { key: "circulaire", label: "Économie circulaire", group: "Industrie et matériaux" },
  { key: "agrifood", label: "Agri-food", group: "Industrie et matériaux" },
  { key: "logistique", label: "Logistique et supply chain", group: "Industrie et matériaux" },
  { key: "robotique", label: "Robotique et automatisation", group: "Industrie et matériaux" },
  { key: "logiciel", label: "Logiciel B2B", group: "Technologies" },
  { key: "ia", label: "Intelligence artificielle", group: "Technologies" },
  { key: "data", label: "Data et infrastructure", group: "Technologies" },
  { key: "cyber", label: "Cybersécurité", group: "Technologies" },
  { key: "semiconducteurs", label: "Semi-conducteurs", group: "Technologies" },
  { key: "quantique", label: "Quantique", group: "Technologies" },
  { key: "iot", label: "Objets connectés", group: "Technologies" },
  { key: "spatial", label: "Spatial", group: "Technologies" },
  { key: "defense", label: "Défense et sécurité", group: "Technologies" },
  { key: "sante", label: "Santé", group: "Santé" },
  { key: "medtech", label: "Dispositifs médicaux", group: "Santé" },
  { key: "biotech", label: "Biotechnologies", group: "Santé" },
  { key: "sante-numerique", label: "Santé numérique", group: "Santé" },
  { key: "grand-age", label: "Grand âge et autonomie", group: "Santé" },
  { key: "education", label: "Éducation", group: "Société" },
  { key: "inclusion", label: "Inclusion", group: "Société" },
  { key: "emploi", label: "Travail et compétences", group: "Société" },
  { key: "logement", label: "Logement", group: "Société" },
  { key: "ville", label: "Ville et territoires", group: "Société" },
  { key: "fintech", label: "Fintech", group: "Services et finance" },
  { key: "assurance", label: "Assurance", group: "Services et finance" },
  { key: "immobilier", label: "Immobilier", group: "Services et finance" },
  { key: "commerce", label: "Commerce et retail", group: "Services et finance" },
  { key: "medias", label: "Médias et contenus", group: "Services et finance" },
] as const;

/** Zones où le fonds investit ; une société s'y rattache par son siège ou son marché principal. */
export const GEOGRAPHIES = [
  { key: "france", label: "France" },
  { key: "europe-ouest", label: "Benelux et DACH" },
  { key: "europe-nord", label: "Pays nordiques" },
  { key: "europe-sud", label: "Europe du Sud" },
  { key: "europe-est", label: "Europe centrale et de l'Est" },
  { key: "royaume-uni", label: "Royaume-Uni" },
  { key: "amerique-nord", label: "Amérique du Nord" },
  { key: "israel", label: "Israël" },
  { key: "afrique", label: "Afrique" },
  { key: "amerique-latine", label: "Amérique latine" },
  { key: "asie", label: "Asie" },
] as const;

export type ThesisProfile = {
  ticket: { minMEUR: number; maxMEUR: number; arrMinMEUR: number };
  stages: { from: SeriesKey; to: SeriesKey };
  role: RoleKey;
  themes: string[];
  /** Secteurs ajoutés par le fonds, hors de la liste proposée (libellés libres). */
  extraThemes: string[];
  geographies: string[];
  answers: Record<string, string>;
};

export const seriesLabel = (k: string) => SERIES.find((s) => s.key === k)?.label ?? k;
export const stagesText = (s: ThesisProfile["stages"]) => (s.from === s.to ? seriesLabel(s.from) : `${seriesLabel(s.from)} à ${seriesLabel(s.to)}`.replace(/^Série (\w+) à Série/, "Séries $1 à"));
export const roleText = (r: RoleKey) => ({ lead: "en lead", colead: "en co-lead", both: "en lead ou en co-lead" })[r];
export const geographiesText = (keys: string[]) => keys.map((k) => GEOGRAPHIES.find((g) => g.key === k)?.label ?? k).join(", ");
export const themesText = (keys: string[]) => keys.map((k) => THEMES.find((t) => t.key === k)?.label ?? k).join(", ");

