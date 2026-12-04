/** Tokenisation commune au BM25 et aux vecteurs locaux : minuscules, sans accents, mots vides retirés, pluriels réduits. */
const STOP = new Set(
  "a au aux avec ce ces cet cette comme d dans de des du elle elles en est et il ils j l la le les leur leurs lui ma mais me mes mon n ne nos notre nous on ou où par pas pour qu que quel quelle quels quelles qui s sa se ses si son sont sur ta te tes ton tu un une vos votre vous y à été être the of and to in is for on by with combien quoi comment quand donc ainsi dont entre vers chez selon afin etc depuis ont avoir fait faire peut plus moins très aussi".split(
    " ",
  ),
);

export { fold } from "@/lib/text";
import { fold } from "@/lib/text";

function stem(w: string): string {
  if (/^\d/.test(w)) return w;
  if (w.length > 4 && /(es|s|x)$/.test(w)) w = w.replace(/(es|s|x)$/, "");
  // Féminins courants : directrice → directeur, financière → financier, vendeuse → vendeur.
  w = w.replace(/trice$/, "teur").replace(/iere$/, "ier").replace(/euse$/, "eur");
  if (w.length > 6) w = w.replace(/(ement|ation|ations|ements|ite|ites|ique|iques)$/, "");
  if (w.length > 4) w = w.replace(/e$/, "");
  return w;
}

export function tokenize(text: string): string[] {
  // Les nombres « 11 620 000 » et « 11,6 » restent des unités : on recolle les milliers et on garde la virgule.
  const prepared = fold(text)
    .replace(/(\d)[\s  ](?=\d{3}(\D|$))/g, "$1")
    .replace(/(\d),(\d)/g, "$1v$2");
  return prepared
    .split(/[^a-z0-9v%€]+/)
    .map((t) => t.replace(/^v+|v+$/g, ""))
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map(stem);
}
