/** Texte comparable : minuscules, sans accents. Partagé par le serveur (recherche) et l'interface (filtres). */
export const fold = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
