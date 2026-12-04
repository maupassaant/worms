/**
 * Phrase d'accueil d'Aujourd'hui : selon l'heure et le jour, dans le fuseau de la personne.
 * Le choix est stable sur la journée (pas de changement à chaque rechargement).
 */
const BY_TIME: [number, string[]][] = [
  [5, ["Encore debout, {n} ?", "Tard ce soir, {n}"]],
  [12, ["Bonjour, {n}", "Belle matinée, {n}", "On commence, {n} ?"]],
  [18, ["Bon après-midi, {n}", "De retour, {n}", "On avance, {n} ?"]],
  [23, ["Bonsoir, {n}", "Dernière ligne droite, {n}", "Encore un dossier, {n} ?"]],
  [24, ["Encore debout, {n} ?", "Tard ce soir, {n}"]],
];
const BY_DAY: Record<number, string> = { 1: "Bonne semaine, {n}", 5: "Bon vendredi, {n}" };

export function greeting(firstName: string, now: Date, tz: string): string {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "numeric", hourCycle: "h23", weekday: "short", day: "numeric", month: "numeric" }).formatToParts(now).map((p) => [p.type, p.value]));
  const hour = Number(parts.hour) % 24;
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
  const seed = Number(parts.day) * 31 + Number(parts.month);
  const pool = [...BY_TIME.find(([until]) => hour < until)![1], ...(hour >= 5 && hour < 12 && BY_DAY[day] ? [BY_DAY[day]] : [])];
  return pool[seed % pool.length].replace("{n}", firstName);
}
