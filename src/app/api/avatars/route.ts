import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { api } from "@/server/http";
import { apiUser } from "@/server/auth";
import { getDb, schema } from "@/server/db/client";
import { storage } from "@/server/storage";
import { UserError } from "@/server/util";
import { audit } from "@/server/ai/client";

export const dynamic = "force-dynamic";
const MAX = 3 * 1024 * 1024;

/** Le type est lu dans le contenu du fichier, jamais dans son nom ni dans l'en-tête envoyé. */
function sniff(b: Buffer): "png" | "jpg" | "webp" | null {
  if (b.length > 8 && b.readUInt32BE(0) === 0x89504e47) return "png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

/** Photo de profil : JPG, PNG ou WebP, 3 Mo au plus. */
export const POST = (req: Request) =>
  api(async () => {
    const user = await apiUser();
    const file = (await req.formData()).get("photo");
    if (!(file instanceof File)) throw new UserError("Aucun fichier reçu.");
    if (file.size > MAX) throw new UserError("La photo dépasse 3 Mo.");
    const body = Buffer.from(await file.arrayBuffer());
    const ext = sniff(body);
    if (!ext) throw new UserError("Format non pris en charge : JPG, PNG ou WebP.");
    await storage.put(`avatars/${user.id}.${ext}`, body);
    const url = `/api/avatars/${user.id}?f=${ext}&v=${Date.now().toString(36)}`;
    const db = await getDb();
    await db.update(schema.users).set({ avatarUrl: url }).where(eq(schema.users.id, user.id));
    await audit("compte.photo", { format: ext }, { userId: user.id });
    return NextResponse.json({ url });
  });

export const DELETE = () =>
  api(async () => {
    const user = await apiUser();
    const db = await getDb();
    await db.update(schema.users).set({ avatarUrl: "" }).where(eq(schema.users.id, user.id));
    await audit("compte.photo_retiree", {}, { userId: user.id });
    return NextResponse.json({ ok: true });
  });
