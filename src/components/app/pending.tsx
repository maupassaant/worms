import { PlugZap } from "lucide-react";
import { EmptyState } from "@/components/ui";

/** État d'un dossier indexé mais pas encore analysé (aucun modèle connecté). */
export function PendingAnalysis({ what }: { what: string }) {
  return (
    <EmptyState title={`${what} en attente d'un modèle`} icon={<PlugZap size={26} />}>
      Les documents sont indexés et interrogeables dans l&apos;onglet Q&amp;A.
    </EmptyState>
  );
}
