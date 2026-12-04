import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { apiUser } from "@/server/auth";
import { conversationMessages, markRead, postChat, type UploadedFile } from "@/server/modules/messages";

export const dynamic = "force-dynamic";

/** Messages d'une conversation (tous, ou ceux après une date) ; la lecture marque la conversation comme lue. */
export const GET = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  api(async () => {
    const user = await apiUser();
    const { id } = await params;
    const after = new URL(req.url).searchParams.get("after") ?? undefined;
    const messages = await conversationMessages(user, id, after);
    await markRead(user, id);
    return NextResponse.json({ messages });
  });

/** Un message : en JSON (texte, réponse) ou en formulaire quand il porte des pièces jointes. */
export const POST = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  api(async () => {
    const user = await apiUser();
    const { id } = await params;
    if ((req.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
      const form = await req.formData();
      const files: UploadedFile[] = [];
      for (const f of form.getAll("files")) if (f instanceof File && f.size > 0) files.push({ name: f.name, buffer: Buffer.from(await f.arrayBuffer()) });
      return NextResponse.json({ message: await postChat(user, id, String(form.get("text") ?? ""), { replyTo: (form.get("replyTo") as string | null) || null, files }) });
    }
    const { text, replyTo } = (await req.json()) as { text?: string; replyTo?: string | null };
    return NextResponse.json({ message: await postChat(user, id, String(text ?? ""), { replyTo: replyTo ?? null }) });
  });
