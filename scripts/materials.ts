/** npm run materials — ingère les fichiers de materials/<société>/ et lance l'analyse si un modèle est connecté. */
import { eq } from "drizzle-orm";

async function main() {
  const { getDb, schema } = await import("../src/server/db/client");
  const { importMaterials, listMaterials } = await import("../src/server/materials");
  const { isLive } = await import("../src/server/env");
  const db = await getDb();
  const found = listMaterials();
  if (found.length === 0) return console.log("materials/ ne contient aucun dossier de société. Voir materials/README.md.");
  const [owner] = await db.select().from(schema.users).where(eq(schema.users.role, "analyste"));
  console.log(`${found.length} dossier(s) dans materials/ · ${isLive() ? "modèle connecté : les analyses seront calculées" : "aucun modèle connecté : indexation seule"}`);
  const res = await importMaterials(owner);
  for (const r of res) console.log(`  ${r.slug} : ${r.documents} nouveau(x) document(s), analyse ${r.mode}`);
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
