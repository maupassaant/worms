import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth";
import { ensureGeneral } from "@/server/modules/messages";
import { EmptyState } from "@/components/ui";

export const metadata = { title: "Messages" };

export default async function MessagesHome() {
  const user = await requireUser();
  if (user.role === "invite") return <EmptyState title="Messagerie réservée à l'équipe du fonds" />;
  redirect(`/messages/${await ensureGeneral()}`);
}
