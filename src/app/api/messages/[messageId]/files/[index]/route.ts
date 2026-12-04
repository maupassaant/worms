import { api, download } from "@/server/http";
import { apiUser } from "@/server/auth";
import { chatFile } from "@/server/modules/messages";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", txt: "text/plain; charset=utf-8", md: "text/plain; charset=utf-8", csv: "text/csv; charset=utf-8" };

/** Une pièce jointe de la messagerie, pour un membre de la conversation seulement. */
export const GET = (_req: Request, { params }: { params: Promise<{ messageId: string; index: string }> }) =>
  api(async () => {
    const user = await apiUser();
    const { messageId, index } = await params;
    const f = await chatFile(user, messageId, Number(index));
    const type = TYPES[f.format] ?? "application/octet-stream";
    // Images et PDF s'ouvrent dans le navigateur ; le reste se télécharge.
    if (/^(image\/|application\/pdf)/.test(type)) return new Response(new Uint8Array(f.data), { headers: { "content-type": type, "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(f.name)}`, "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" } });
    return download(f.data, f.name, type);
  });
