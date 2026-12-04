/** Le logo du fonds, tel que le désigne config/fund.json. Public : il s'affiche aussi à la connexion. */
import fs from "node:fs";
import path from "node:path";
import { fundLogoFile } from "@/server/fund-config";

const TYPES: Record<string, string> = { ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };

export const dynamic = "force-dynamic";
export async function GET() {
  const file = fundLogoFile();
  if (!file) return new Response(null, { status: 404 });
  const headers = new Headers();
  headers.set("content-type", TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream");
  headers.set("cache-control", "public, max-age=86400");
  headers.set("x-content-type-options", "nosniff");
  // Un SVG ouvert seul ne doit exécuter aucun script.
  headers.set("content-security-policy", "default-src 'none'; style-src 'unsafe-inline'");
  return new Response(new Uint8Array(fs.readFileSync(/*turbopackIgnore: true*/ file)), { headers });
}
