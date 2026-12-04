import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { apiUser } from "@/server/auth";
import { mentionables } from "@/server/modules/refs";
import { listConversations } from "@/server/modules/messages";

export const dynamic = "force-dynamic";

/** Ce que la personne peut citer dans un message, et les conversations où l'envoyer. Chargé une fois, filtré dans le navigateur. */
export const GET = () =>
  api(async () => {
    const user = await apiUser();
    if (user.role === "invite") return NextResponse.json({ me: user.id, items: [], conversations: [] });
    const conversations = (await listConversations(user)).map((c) => ({ id: c.id, kind: c.kind, title: c.title, members: c.members.map((m) => m.id) }));
    return NextResponse.json({ me: user.id, items: await mentionables(user), conversations });
  });
