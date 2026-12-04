/**
 * Connexion à la base.
 *  - DATABASE_URL défini (docker compose) : Postgres + pgvector via node-postgres.
 *  - sinon : PGlite, un Postgres embarqué (WASM) avec pgvector, stocké dans ./.data.
 * Le même schéma et les mêmes migrations servent aux deux.
 */
import path from "node:path";
import fs from "node:fs";
import { sql } from "drizzle-orm";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "./schema";
import { DATA_DIR, ROOT } from "../env";

export type Db = PgliteDatabase<typeof schema>;
export { schema };

type Holder = { db?: Db; opening?: Promise<Db>; ready?: Promise<void>; close?: () => Promise<void> };
const g = globalThis as unknown as { __worms?: Holder };
const holder: Holder = (g.__worms ??= {});

async function open(): Promise<Db> {
  const migrationsFolder = path.join(ROOT, "drizzle");
  const url = process.env.DATABASE_URL?.trim();
  if (url) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const pool = new Pool({ connectionString: url, max: 8 });
    // Postgres peut mettre quelques secondes à accepter les connexions au démarrage du conteneur.
    for (let i = 0; ; i++) {
      try {
        await pool.query("select 1");
        break;
      } catch (e) {
        if (i >= 30) throw e;
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    await pool.query("create extension if not exists vector");
    const db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder });
    holder.close = () => pool.end();
    return db as unknown as Db;
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { vector } = await import("@electric-sql/pglite-pgvector");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const memory = process.env.WORMS_DB === "memory";
  if (!memory) fs.mkdirSync(DATA_DIR, { recursive: true });
  const client = new PGlite({ dataDir: memory ? undefined : path.join(DATA_DIR, "pglite"), extensions: { vector } });
  await client.exec("create extension if not exists vector");
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  holder.close = () => client.close();
  return db;
}

/** Base ouverte et migrée, sans attendre le seed (réservé au seed lui-même). */
export async function rawDb(): Promise<Db> {
  if (holder.db) return holder.db;
  holder.opening ??= open().then((db) => (holder.db = db));
  return holder.opening;
}

/** Base prête à servir : migrée et, au premier démarrage, alimentée par le seed. */
export async function getDb(): Promise<Db> {
  const db = await rawDb();
  if ((globalThis as { __wormsSeeding?: boolean }).__wormsSeeding) return db;
  holder.ready ??= import("../seed").then((m) => m.seedIfEmpty());
  await holder.ready;
  return db;
}


export async function ping(): Promise<boolean> {
  const db = await rawDb();
  await db.execute(sql`select 1`);
  return true;
}
