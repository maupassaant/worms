import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { apiUser } from "@/server/auth";
import { toggleReaction } from "@/server/modules/messages";

export const dynamic = "force-dynamic";

/** Ajoute ou retire une réaction de la personne connectée. */
export const POST = (req: Request, { params }: { params: Promise<{ messageId: string }> }) =>
  api(async () => {
    const user = await apiUser();
    const { emoji } = (await req.json()) as { emoji?: string };
    return NextResponse.json({ reactions: await toggleReaction(user, (await params).messageId, String(emoji ?? "")) });
  });
