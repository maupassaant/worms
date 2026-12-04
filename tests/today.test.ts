/** Aujourd'hui : la liste d'actions est calculée depuis l'état réel des dossiers, et filtrée par compte. */
import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db/client";
import { todayItems } from "@/server/modules/today";
import { toggleTask } from "@/server/modules/workspace";
import type { SessionUser } from "@/server/auth";

let users: Record<string, SessionUser> = {};
beforeAll(async () => {
  const db = await getDb();
  users = Object.fromEntries((await db.select().from(schema.users)).map((u) => [u.role, { id: u.id, email: u.email, name: u.name, role: u.role, title: u.title }]));
});

describe("aujourd'hui", () => {
  it("liste ce qui attend une action, avec le lien où agir", async () => {
    const { items, activeDeals } = await todayItems(users.associate);
    expect(activeDeals).toBe(14); // le dossier d'exemple et treize fiches de dealflow en cours
    const kinds = new Set(items.map((i) => i.kind));
    for (const k of ["tache", "email", "memo"]) expect(kinds, k).toContain(k);
    expect(items.find((i) => i.kind === "email")).toMatchObject({ title: "7 emails à traiter", href: "/inbox" });
    expect(items.every((i) => i.href.startsWith("/"))).toBe(true);
  });
  it("« Moi » ne garde que mes tâches et ce qui relève de mon rôle", async () => {
    const mine = (await todayItems(users.associate)).items.filter((i) => i.mine);
    expect(mine.filter((i) => i.kind === "tache").every((i) => i.who === "Sacha Morin")).toBe(true);
    expect(mine.some((i) => i.kind === "memo")).toBe(false);
    expect((await todayItems(users.partner)).items.filter((i) => i.mine).some((i) => i.kind === "memo")).toBe(true);
  });
  it("une action faite disparaît de la liste", async () => {
    const before = (await todayItems(users.associate)).items;
    const task = before.find((i) => i.kind === "tache" && i.mine)!;
    const db = await getDb();
    const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.slug, "oriel"));
    await toggleTask(deal.id, task.taskId!);
    const after = (await todayItems(users.associate)).items;
    expect(after.some((i) => i.id === task.id)).toBe(false);
    expect(after.length).toBe(before.length - 1);
  });
  it("le compte invité ne voit rien", async () => {
    expect(await todayItems(users.invite)).toEqual({ items: [], activeDeals: 0 });
  });
});
