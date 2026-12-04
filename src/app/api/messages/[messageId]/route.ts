import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { apiUser } from "@/server/auth";
import { deleteChat, editChat } from "@/server/modules/messages";

export const dynamic = "force-dynamic";

/** L'auteur modifie le texte de son message. */
export const PATCH = (req: Request, { params }: { params: Promise<{ messageId: string }> }) =>
  api(async () => {
    const user = await apiUser();
    const { text } = (await req.json()) as { text?: string };
    return NextResponse.json({ message: await editChat(user, (await params).messageId, String(text ?? "")) });
  });

/** L'auteur supprime son message ; sa place reste dans la conversation. */
export const DELETE = (_req: Request, { params }: { params: Promise<{ messageId: string }> }) =>
  api(async () => {
    await deleteChat(await apiUser(), (await params).messageId);
    return NextResponse.json({ ok: true });
  });
