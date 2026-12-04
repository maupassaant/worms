/** Remet Worms à zéro : supprime la base embarquée et les fichiers déposés. Le seed se relancera au prochain démarrage. */
import fs from "node:fs";
import { DATA_DIR, STORAGE_DIR } from "../src/server/env";

if (process.env.DATABASE_URL) {
  console.log("DATABASE_URL est défini : la base Postgres n'est pas touchée par ce script. Avec Docker : `docker compose down -v`.");
} else {
  fs.rmSync(`${DATA_DIR}/pglite`, { recursive: true, force: true });
  console.log(`Base embarquée supprimée (${DATA_DIR}/pglite).`);
}
fs.rmSync(STORAGE_DIR, { recursive: true, force: true });
console.log(`Fichiers déposés supprimés (${STORAGE_DIR}). Relancez l'application : les données de démonstration seront rechargées.`);
