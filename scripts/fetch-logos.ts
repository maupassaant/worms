/**
 * npm run logos:fetch : cherche le logo de chaque dossier qui a un site et pas encore de logo.
 * À lancer une fois sur une base existante ; les nouveaux dossiers le font d'eux-mêmes.
 */
import { getDb, schema } from "../src/server/db/client";
import { refreshLogo } from "../src/server/modules/logo";

const db = await getDb();
const deals = (await db.select().from(schema.deals)).filter((d) => d.website && !d.logoUrl);
console.log(`${deals.length} dossier(s) avec un site et sans logo.`);
for (const d of deals) {
  try {
    await refreshLogo(d.id);
    console.log(`  ✓ ${d.name}`);
  } catch (e) {
    console.log(`  · ${d.name} : ${(e as Error).message}`);
  }
}
process.exit(0);
