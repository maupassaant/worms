/**
 * Démarrage du serveur : ouverture de la base, migrations, seed au premier lancement.
 * Fait ici plutôt qu'à la première requête, pour que l'application soit prête dès qu'elle répond.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { getDb } = await import("./server/db/client");
  const { aiMode } = await import("./server/env");
  await getDb();
  if (process.env.WORMS_AUTOLOGIN) console.warn(`[worms] MODE APERÇU : connexion d'office en tant que « ${process.env.WORMS_AUTOLOGIN} ». À ne jamais utiliser hors démonstration.`);
  console.log(`[worms] prêt — ${aiMode() === "live" ? "modèle connecté" : "mode démo (aucune clé API)"}.`);
}
