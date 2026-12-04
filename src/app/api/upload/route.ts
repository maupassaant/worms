import { MAX_UPLOAD_BYTES } from "@/server/ingest";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { api } from "@/server/http";
import { apiUser, requireTeam, requireDeal } from "@/server/auth";
import { startUpload, type UploadFile } from "@/server/modules/deals";
import { demoCompanies, readDemoFile } from "@/server/demo/cache";
import { listMaterials } from "@/server/materials";
import { UserError } from "@/server/util";
import { formatOf } from "@/server/ingest/parse";
import { FOLDERS } from "@/lib/folders";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Dépôt de fichiers (multipart) ou d'un fichier d'exemple déjà présent sur le serveur (`sample`). */
export const POST = (req: Request) =>
  api(async () => {
    const user = requireTeam(await apiUser());
    const form = await req.formData();
    const dealId = (form.get("dealId") as string) || null;
    if (dealId) await requireDeal(user, dealId);
    const files: UploadFile[] = [];
    // Bornes vérifiées avant de charger les fichiers en mémoire.
    const sent = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    if (sent.length > 30) throw new UserError("30 fichiers au plus par dépôt.");
    const big = sent.find((f) => f.size > MAX_UPLOAD_BYTES);
    if (big) throw new UserError(`« ${big.name} » dépasse 32 Mo. Scindez le fichier ou compressez-le.`);
    for (const f of sent) {
      const buffer = Buffer.from(await f.arrayBuffer());
      if (/\.zip$/i.test(f.name)) files.push(...(await unzip(f.name, buffer)));
      else files.push({ name: f.name, buffer });
    }
    if (files.length > 30) throw new UserError(`${files.length} fichiers lisibles : 30 au plus par dépôt.`);
    for (const s of form.getAll("sample")) {
      const [origin, slug, name] = String(s).split("/");
      if (origin === "demo") {
        const doc = demoCompanies().find((c) => c.slug === slug)?.documents.find((d) => d.inbox && d.filename === name);
        if (!doc) throw new UserError("Fichier d'exemple introuvable.", 404);
        files.push({ name: doc.filename, buffer: readDemoFile(doc) });
      } else {
        const file = listMaterials().find((m) => m.slug === slug)?.inbox.find((p) => path.basename(p) === name);
        if (!file) throw new UserError("Fichier introuvable dans materials/.", 404);
        files.push({ name: path.basename(file), buffer: fs.readFileSync(file) });
      }
    }
    const folder = String(form.get("folder") ?? "");
    if (folder && !FOLDERS.some((x) => x.key === folder)) throw new UserError("Dossier de rangement inconnu.");
    const r = await startUpload(user, dealId, files, { website: String(form.get("website") ?? ""), notes: String(form.get("notes") ?? ""), folder });
    return NextResponse.json(r);
  });

/** Archive ZIP d'une data room : les pièces lisibles, sans les fichiers système, à plat. */
async function unzip(name: string, buffer: Buffer): Promise<UploadFile[]> {
  const JSZip = (await import("jszip")).default;
  let zip: Awaited<ReturnType<typeof JSZip.loadAsync>>;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new UserError(`« ${name} » n'est pas une archive ZIP lisible.`);
  }
  const out: UploadFile[] = [];
  for (const entry of Object.values(zip.files)) {
    const base = path.basename(entry.name);
    if (entry.dir || entry.name.startsWith("__MACOSX/") || base.startsWith(".") || !formatOf(base)) continue;
    const data = await entry.async("nodebuffer");
    if (data.length > MAX_UPLOAD_BYTES) throw new UserError(`« ${base} » (dans ${name}) dépasse 32 Mo.`);
    out.push({ name: base, buffer: data });
    if (out.length > 30) throw new UserError(`« ${name} » contient plus de 30 pièces lisibles : déposez-la en plusieurs fois.`);
  }
  if (out.length === 0) throw new UserError(`« ${name} » ne contient aucune pièce lisible (PDF, XLSX, DOCX, PPTX).`);
  return out;
}
