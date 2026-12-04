/** Ajout d'une startup : lecture des pièces avant création, pour pré-remplir la fiche. */
import { parseDocument, formatOf } from "../ingest/parse";
import { guessCategory } from "../ingest";
import { findDemoDoc } from "../demo/cache";
import { sha256 } from "../util";
import { readDeck, type DeckFacts } from "@/lib/intake";

export type Peeked = { files: { name: string; deck: boolean; supported: boolean; pages: number }[]; facts: DeckFacts; deckName: string | null };

export async function peekFiles(files: { name: string; buffer: Buffer }[]): Promise<Peeked> {
  const metas = files.map((f) => ({ name: f.name, supported: Boolean(formatOf(f.name)), category: guessCategory(f.name), format: formatOf(f.name) }));
  // Le deck : celui que son nom désigne, sinon le premier PDF ou PowerPoint.
  const byName = metas.findIndex((m) => m.category === "deck" && m.supported);
  const deckIdx = byName >= 0 ? byName : metas.findIndex((m) => m.format === "pdf" || m.format === "pptx");
  let facts: DeckFacts = {};
  let pages = 0;
  if (deckIdx >= 0) {
    const f = files[deckIdx];
    const demo = findDemoDoc(sha256(f.buffer));
    if (demo) {
      const c = demo.company;
      const ex = (value: string) => ({ value, page: null, from: "exemple" as const });
      facts = { name: ex(c.name), website: ex(c.website), tagline: ex(c.tagline), theme: ex(c.theme), city: ex(c.city), round: ex(c.round.name), amount: ex(String(c.round.amountMEUR).replace(".", ",")) };
      pages = demo.doc.pages;
    } else {
      try {
        const parsed = await parseDocument(f.buffer, f.name);
        pages = parsed.pages.length;
        facts = readDeck(parsed.pages, f.name);
      } catch {
        facts = {};
      }
    }
  }
  return { files: metas.map((m, i) => ({ name: m.name, deck: i === deckIdx, supported: m.supported, pages: i === deckIdx ? pages : 0 })), facts, deckName: deckIdx >= 0 ? files[deckIdx].name : null };
}
