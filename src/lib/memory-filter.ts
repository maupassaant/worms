/**
 * Filtres de la mémoire du fonds, partagés par l'écran et par l'export : la liste exportée est
 * exactement celle qu'on voit. Les filtres s'écrivent dans l'adresse, l'export les relit.
 */
import { fold } from "./text";

export type MemoryRow = {
  id: string; slug: string; name: string; theme: string; roundName: string; stage: string; city: string; roundAmountMeur: number | null;
  origin: string; ownerName: string | null; firstContact: string; lastContact: string;
  decision: { verdict: string; reason: string; at: string } | null; tags: string[]; followUpAt: string | null; revisitCondition: string;
};

export type MemoryFilters = {
  q: string; themes: string[]; rounds: string[]; stages: string[]; reasons: string[]; tags: string[]; owners: string[]; origins: string[];
  relance: "" | "prevue" | "echue" | "aucune"; contact: "" | "30" | "90" | "365" | "plus";
};

export const EMPTY_FILTERS: MemoryFilters = { q: "", themes: [], rounds: [], stages: [], reasons: [], tags: [], owners: [], origins: [], relance: "", contact: "" };

const LISTS = ["themes", "rounds", "stages", "reasons", "tags", "owners", "origins"] as const;
export type ListKey = (typeof LISTS)[number];

/** Nombre de filtres posés, hors recherche texte. */
export const activeCount = (f: MemoryFilters) => LISTS.reduce((n, k) => n + f[k].length, 0) + (f.relance ? 1 : 0) + (f.contact ? 1 : 0);

const day = 864e5;

export function filterMemory(rows: MemoryRow[], f: MemoryFilters, now = new Date()): MemoryRow[] {
  const today = now.toISOString().slice(0, 10);
  const q = fold(f.q.trim());
  return rows.filter((r) => {
    if (q && !fold([r.name, r.city, r.decision?.reason ?? "", r.revisitCondition, ...r.tags].join(" ")).includes(q)) return false;
    if (f.themes.length && !f.themes.includes(r.theme)) return false;
    if (f.rounds.length && !f.rounds.includes(r.roundName)) return false;
    if (f.stages.length && !f.stages.includes(r.stage)) return false;
    if (f.reasons.length && !(r.decision && f.reasons.includes(r.decision.reason))) return false;
    if (f.tags.length && !f.tags.some((t) => r.tags.includes(t))) return false;
    if (f.owners.length && !f.owners.includes(r.ownerName ?? "")) return false;
    if (f.origins.length && !f.origins.includes(r.origin)) return false;
    if (f.relance === "aucune" && r.followUpAt) return false;
    if (f.relance === "prevue" && !(r.followUpAt && r.followUpAt >= today)) return false;
    if (f.relance === "echue" && !(r.followUpAt && r.followUpAt < today)) return false;
    if (f.contact) {
      const age = (now.getTime() - new Date(r.lastContact).getTime()) / day;
      if (f.contact === "plus" ? age <= 365 : age > Number(f.contact)) return false;
    }
    return true;
  });
}

/** Filtres → paramètres d'adresse, dans un ordre stable (c'est aussi l'objet validé pour l'export). */
export function encodeFilters(f: MemoryFilters): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q.trim());
  for (const k of LISTS) if (f[k].length) p.set(k, [...f[k]].sort().join("|"));
  if (f.relance) p.set("relance", f.relance);
  if (f.contact) p.set("contact", f.contact);
  return p.toString();
}

export function decodeFilters(s: string | URLSearchParams): MemoryFilters {
  const p = typeof s === "string" ? new URLSearchParams(s) : s;
  const list = (k: string) => (p.get(k) ? p.get(k)!.split("|").filter(Boolean).slice(0, 50) : []);
  const relance = p.get("relance") ?? "";
  const contact = p.get("contact") ?? "";
  return {
    q: (p.get("q") ?? "").slice(0, 120),
    themes: list("themes"), rounds: list("rounds"), stages: list("stages"), reasons: list("reasons"), tags: list("tags"), owners: list("owners"), origins: list("origins"),
    relance: (["prevue", "echue", "aucune"].includes(relance) ? relance : "") as MemoryFilters["relance"],
    contact: (["30", "90", "365", "plus"].includes(contact) ? contact : "") as MemoryFilters["contact"],
  };
}

/** Les colonnes de l'export : ce que l'écran montre, et ce qu'il garde en détail. */
export function memoryTable(rows: MemoryRow[], labels: { theme: (k: string) => string; stage: (k: string) => string; verdict: (k: string) => string }) {
  const d = (iso: string | null) => (iso ? iso.slice(0, 10) : "");
  const header = ["Société", "Secteur", "Tour", "Montant du tour (M€)", "Étape", "Ville", "Origine", "Responsable", "Premier contact", "Dernier contact", "Dernière décision", "Motif", "Date de la décision", "Condition pour revoir", "Relance", "Étiquettes"];
  const body = rows.map((r) => [r.name, labels.theme(r.theme), r.roundName, r.roundAmountMeur ?? "", labels.stage(r.stage), r.city, r.origin, r.ownerName ?? "", d(r.firstContact), d(r.lastContact), r.decision ? labels.verdict(r.decision.verdict) : "", r.decision?.reason ?? "", d(r.decision?.at ?? null), r.revisitCondition, r.followUpAt ?? "", r.tags.join(", ")]);
  return { header, body };
}

/** CSV lisible par Excel en français : point-virgule, guillemets, BOM UTF-8. */
export function toCsv(header: string[], body: (string | number)[][]): string {
  const cell = (v: string | number) => { const s = String(v); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return `﻿${[header, ...body].map((r) => r.map(cell).join(";")).join("\r\n")}\r\n`;
}
