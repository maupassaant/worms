/** Dossiers thématiques de la data room. Une pièce y est rangée d'après sa catégorie, sauf si quelqu'un l'a déplacée. */
export const FOLDERS = [
  { key: "deck", label: "Deck" },
  { key: "finance", label: "Finance" },
  { key: "commercial", label: "Commercial" },
  { key: "juridique", label: "Juridique" },
  { key: "produit", label: "Produit et technologie" },
  { key: "rh", label: "Équipe et RH" },
  { key: "impact", label: "Impact" },
  { key: "reunion", label: "Réunions" },
  { key: "reporting", label: "Reporting" },
  { key: "autre", label: "Autres" },
] as const;
export const folderOf = (d: { folder: string; category: string }) => d.folder || (FOLDERS.some((f) => f.key === d.category) ? d.category : "autre");
export const PROVENANCE_LABEL: Record<string, string> = { startup: "Startup", fonds: "Fonds", ia: "Worms", tiers: "Tiers" };
