import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth";
import { openConversation } from "@/server/modules/messages";
import { EmptyState } from "@/components/ui";

/** Une personne citée dans un message : son nom mène à la conversation privée avec elle. */
export default async function MessageTo({ params }: { params: Promise<{ userId: string }> }) {
  const user = await requireUser();
  if (user.role === "invite") return <EmptyState title="Messagerie réservée à l'équipe du fonds" />;
  const { userId } = await params;
  redirect(`/messages/${await openConversation(user, "direct", [userId])}`);
}
