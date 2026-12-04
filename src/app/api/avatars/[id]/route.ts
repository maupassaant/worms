import { api } from "@/server/http";
import { apiUser } from "@/server/auth";
import { storage } from "@/server/storage";
import { UserError } from "@/server/util";

export const dynamic = "force-dynamic";
const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

/** Les photos de l'équipe, visibles des personnes connectées. */
export const GET = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  api(async () => {
    await apiUser();
    const { id } = await params;
    const f = new URL(req.url).searchParams.get("f") ?? "";
    if (!TYPES[f] || !/^[\w-]+$/.test(id)) throw new UserError("Photo introuvable.", 404);
    const body = await storage.get(`avatars/${id}.${f}`).catch(() => null);
    if (!body) throw new UserError("Photo introuvable.", 404);
    return new Response(new Uint8Array(body), { headers: { "content-type": TYPES[f], "x-content-type-options": "nosniff", "cache-control": "private, max-age=86400", "content-security-policy": "default-src 'none'; sandbox" } });
  });
