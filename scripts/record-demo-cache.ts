/**
 * npm run demo:record
 * Fige dans demo/cache les analyses des dossiers calculées par le modèle (vos matériaux),
 * pour que la démo tourne ensuite sans clé. À lancer après `npm run materials` avec une clé.
 */
import { isNull } from "drizzle-orm";

async function main() {
  const { getDb, schema } = await import("../src/server/db/client");
  const { recordDeal } = await import("../src/server/demo/record");
  const db = await getDb();
  const deals = await db.select().from(schema.deals).where(isNull(schema.deals.demoSlug));
  if (deals.length === 0) return console.log("Aucun dossier analysé hors jeu d'exemple. Déposez vos fichiers dans materials/ puis lancez `npm run materials` avec une clé API.");
  for (const d of deals) {
    const r = await recordDeal(d.id);
    console.log(r ? `✓ ${r.slug} : ${r.variants} version(s), ${r.documents} document(s) → ${r.file}` : `… ${d.slug} : pas encore d'analyse (aucun modèle connecté au moment de l'import)`);
  }
  console.log("\nCommitez demo/cache et demo/files, puis `npm run reset` : la démo rejouera ces dossiers sans modèle.");
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
