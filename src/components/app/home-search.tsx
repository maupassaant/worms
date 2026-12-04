"use client";
import { useApp } from "./providers";
import { SearchPalette } from "./search";

/** La recherche de l'accueil : la même que ⌘K, posée dans la page, résultats juste en dessous. */
export function HomeSearch({ canAdd }: { canAdd: boolean }) {
  const { search, openUpload, openImport } = useApp();
  const actions = canAdd ? [{ label: "Ajouter une startup", keys: "n", run: () => openUpload() }, { label: "Importer des startups", run: openImport }] : [];
  return <SearchPalette inline deals={search.deals} vehicles={search.vehicles} close={() => {}} actions={actions} />;
}
