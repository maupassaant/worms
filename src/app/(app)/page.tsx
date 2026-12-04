import { requireUser } from "@/server/auth";
import { board, trails } from "@/server/modules/dealflow";
import { EmptyState, PageHeader } from "@/components/ui";
import { DropButton, ImportButton } from "@/components/app/buttons";
import { Dealflow } from "@/components/app/dealflow";
import { currentScope, inScope } from "@/server/scope";

export const metadata = { title: "Dealflow" };

export default async function DealflowPage() {
  const user = await requireUser();
  const scope = await currentScope();
  const cards = (await board(user)).filter((c) => inScope(scope, c.vehicleKey));
  const paths = await trails(cards.map((c) => c.id));
  return (
    <>
      <PageHeader title="Dealflow" actions={user.role === "invite" || cards.length === 0 ? undefined : <><ImportButton /><DropButton /></>} />
      {cards.length === 0 ? (
        <EmptyState title={user.role === "invite" ? "Aucun dossier ne vous est ouvert" : "Le dealflow est vide"} action={user.role === "invite" ? undefined : <div className="flex gap-2"><ImportButton /><DropButton /></div>}>
          {user.role === "invite" ? "Un membre de l'équipe doit vous ajouter à un dossier." : "Déposez un premier deck."}
        </EmptyState>
      ) : (
        <Dealflow rows={cards.map((c) => ({ ...c, trail: paths[c.id] ?? [{ stage: c.stage, days: c.days, current: true }] }))} canAdd={user.role !== "invite"} />
      )}
    </>
  );
}
