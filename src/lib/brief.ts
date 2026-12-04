/**
 * Synthèse de l'analyse initiale : outils communs au cache, au pipeline et à l'écran.
 * Les sources d'une synthèse sont à plusieurs niveaux (chiffres, fondateurs, segments…) :
 * on les traite toutes de la même façon, en parcourant l'objet.
 */
/** Applique `fn` à chaque liste `sources` de l'objet, à toute profondeur. */
export function mapSources<In, Out>(value: unknown, fn: (list: In[]) => Out[]): unknown {
  if (Array.isArray(value)) return value.map((v) => mapSources(v, fn));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === "sources" && Array.isArray(v) ? fn(v as In[]) : mapSources(v, fn)]));
  return value;
}

/** « il y a 11 mois » à partir d'une période AAAA-MM. */
export function monthsAgo(period: string, now = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})$/.exec(period);
  if (!m) return null;
  return (now.getFullYear() - Number(m[1])) * 12 + (now.getMonth() + 1 - Number(m[2]));
}
