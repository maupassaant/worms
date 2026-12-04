/** Véhicules : formes et libellés partagés entre le serveur et l'écran. */
import { amountM } from "./format";

export type ThesisV = { stages: string[]; ticketMin: number | null; ticketMax: number | null; geographies: string[]; sectors: string[] };

export type VehicleRow = {
  key: string; name: string; vintage: number | null; currency: string; status: string; committedM: number | null; period: string;
  thesis: ThesisV; thesisPublished: boolean; invested: number | null; participations: number; lastActivity: string; sourceUrl: string; sourceLabel: string;
};

export const STATUS: Record<string, string> = { actif: "Actif", levee: "En levée", historique: "Historique" };

export const SERIES: Record<string, string> = { Seed: "Seed", A: "Série A", B: "Série B", C: "Série C", D: "Série D", E: "Série E et plus" };

export const statusTone = (s: string) => (s === "actif" ? "green" : s === "levee" ? "info" : "neutral") as "green" | "info" | "neutral";

export const thesisRows = (t: ThesisV, cur: string, sectorLabel: (k: string) => string) => [
  ["Stades", t.stages.map((s) => SERIES[s] ?? s).join(", ")],
  ["Tickets", t.ticketMin === null && t.ticketMax === null ? "" : `${amountM(t.ticketMin, cur).replace(/ M.*$/, "")} à ${amountM(t.ticketMax, cur)}`],
  ["Géographies", t.geographies.join(", ")],
  ["Secteurs", t.sectors.map(sectorLabel).join(", ")],
] as const;
