/**
 * Découpage adapté au type de document.
 *  - slides (deck PDF, PPTX) : une slide = un passage, elle se lit d'un bloc ;
 *  - tableurs : paquets de lignes, l'en-tête répété dans chaque paquet pour garder le sens des colonnes ;
 *  - texte long (rapports PDF, DOCX) : par titre de section, puis par taille avec recouvrement.
 */
import type { ParsedDoc } from "./parse";

export type Chunk = { page: number; ord: number; label: string; text: string };

const MAX = 1400;

function bySize(lines: string[], max = MAX, overlap = 1): string[] {
  const out: string[] = [];
  let cur: string[] = [];
  let len = 0;
  for (const l of lines) {
    if (len + l.length > max && cur.length) {
      out.push(cur.join("\n"));
      cur = cur.slice(-overlap);
      len = cur.reduce((a, b) => a + b.length, 0);
    }
    cur.push(l);
    len += l.length;
  }
  if (cur.length) out.push(cur.join("\n"));
  return out;
}

export function chunkDocument(doc: ParsedDoc): Chunk[] {
  const chunks: Chunk[] = [];
  let ord = 0;
  for (const p of doc.pages) {
    const text = p.text.trim();
    if (!text) continue;
    if (doc.format === "xlsx") {
      const rows = text.split("\n");
      const header = rows[0];
      for (let i = 1; i < Math.max(rows.length, 2); i += 30) {
        const body = rows.slice(i, i + 30);
        chunks.push({ page: p.page, ord: ord++, label: p.label, text: [header, ...body].join("\n") });
      }
      continue;
    }
    if (text.length <= MAX + 300) {
      chunks.push({ page: p.page, ord: ord++, label: p.label, text });
      continue;
    }
    // Texte long : on coupe d'abord aux titres (« ## » pour Word, « 1. Titre » pour les rapports).
    const sections: string[][] = [[]];
    for (const line of text.split("\n")) {
      if (/^(## |\d+\.\s+[A-ZÀ-Ý])/.test(line) && sections[sections.length - 1].length) sections.push([]);
      sections[sections.length - 1].push(line);
    }
    for (const sec of sections) for (const part of bySize(sec)) chunks.push({ page: p.page, ord: ord++, label: p.label, text: part });
  }
  return chunks;
}
