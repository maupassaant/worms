/** Mémoire : filtres partagés par l'écran et l'export, export validé avant de sortir. */
import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { getDb, schema } from "@/server/db/client";
import { memoryCompanies, memoryExport } from "@/server/modules/memory";
import { approve, requireApproval } from "@/server/modules/workspace";
import { EMPTY_FILTERS, decodeFilters, encodeFilters, filterMemory, toCsv } from "@/lib/memory-filter";
import type { SessionUser } from "@/server/auth";

let users: Record<string, SessionUser> = {};
beforeAll(async () => {
  const db = await getDb();
  users = Object.fromEntries((await db.select().from(schema.users)).map((u) => [u.role, { id: u.id, email: u.email, name: u.name, role: u.role, title: u.title }]));
});

describe("filtres de la mémoire", () => {
  it("s'écrivent dans l'adresse et se relisent à l'identique", () => {
    const f = { ...EMPTY_FILTERS, themes: ["sante", "environnement"], reasons: ["Trop tôt"], relance: "echue" as const, q: "lyon" };
    expect(decodeFilters(encodeFilters(f))).toEqual({ ...f, themes: ["environnement", "sante"] });
    expect(encodeFilters(EMPTY_FILTERS)).toBe("");
  });
  it("retiennent les sociétés refusées pour un motif, ou par secteur", async () => {
    const rows = await memoryCompanies(users.associate);
    const tooEarly = filterMemory(rows, { ...EMPTY_FILTERS, reasons: ["Trop tôt"] });
    expect(tooEarly.length).toBeGreaterThan(0);
    expect(tooEarly.every((r) => r.decision?.reason === "Trop tôt")).toBe(true);
    const health = filterMemory(rows, { ...EMPTY_FILTERS, themes: ["sante"] });
    expect(health.every((r) => r.theme === "sante")).toBe(true);
  });
  it("le CSV s'ouvre dans Excel en français", () => {
    const csv = toCsv(["Société", "Motif"], [["Rubblr", 'Trop tôt; "volume"']]);
    expect(csv.startsWith("﻿Société;Motif\r\n")).toBe(true);
    expect(csv).toContain('"Trop tôt; ""volume"""');
  });
});

describe("export de la mémoire", () => {
  it("ne sort qu'après validation de ce contenu précis", async () => {
    const x = await memoryExport(users.associate, "themes=sante");
    await expect(requireApproval(null, "memoire_export", x.subject)).rejects.toThrow(/validé/);
    await approve(null, users.associate.id, "memoire_export", x.subject);
    await expect(requireApproval(null, "memoire_export", x.subject)).resolves.toBeTruthy();
    // Une autre sélection est un autre objet : elle demande sa propre validation.
    const y = await memoryExport(users.associate, "themes=industrie");
    await expect(requireApproval(null, "memoire_export", y.subject)).rejects.toThrow(/validé/);
  });
  it("la route d'export appelle requireApproval", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "src/app/api/memoire/export/route.ts"), "utf8");
    expect(src).toContain('requireApproval(null, "memoire_export", x.subject)');
  });
});
