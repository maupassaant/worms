/** npm run seed — initialise la base si elle est vide (fait automatiquement au premier démarrage). */
import("../src/server/db/client").then(async ({ getDb, schema }) => {
  const db = await getDb();
  const deals = await db.select().from(schema.deals);
  console.log(`Base prête : ${deals.length} dossier(s) — ${deals.map((d) => d.name).join(", ")}`);
  process.exit(0);
});
