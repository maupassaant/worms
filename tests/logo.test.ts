import http from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.env.WORMS_DB = "memory";
delete process.env.ANTHROPIC_API_KEY;

// Un PNG de 64 × 64 (en-tête suffisant pour la lecture de la largeur) et un SVG.
const png = (w: number) => { const b = Buffer.alloc(40); b.writeUInt32BE(0x89504e47, 0); b.writeUInt32BE(0x0d0a1a0a, 4); b.writeUInt32BE(13, 8); b.write("IHDR", 12); b.writeUInt32BE(w, 16); b.writeUInt32BE(w, 20); return b; };
const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>');
let server: http.Server;
let base = "";

beforeAll(async () => {
  server = http.createServer((req, res) => {
    const send = (type: string, body: Buffer | string, status = 200) => { res.writeHead(status, { "content-type": type }); res.end(body); };
    if (req.url === "/") return send("text/html", `<html><head><link rel="icon" href="/fav-16.png" sizes="16x16"><link rel="apple-touch-icon" sizes="180x180" href="/apple.png"><link rel="icon" type="image/svg+xml" href="/icon.svg"></head><body><img class="site-logo" src="/wordmark.png"></body></html>`);
    if (req.url === "/apple.png") return send("text/plain", png(180)); // type annoncé faux : le contenu fait foi
    if (req.url === "/icon.svg") return send("image/svg+xml", svg);
    if (req.url === "/fav-16.png") return send("image/png", png(16));
    if (req.url === "/moved") { res.writeHead(302, { location: "/" }); return res.end(); }
    if (req.url === "/bare") return send("text/html", "<html><head></head></html>");
    if (req.url === "/favicon.ico") return send("image/png", png(16));
    send("text/plain", "absent", 404);
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
}, 60_000);
afterAll(() => server.close());

describe("logo récupéré sur le site de la société", () => {
  it("classe les icônes déclarées : icône Apple, SVG, image « logo », puis favicon", async () => {
    const { logoCandidates } = await import("@/server/modules/logo");
    const html = `<link rel="icon" href="/fav-16.png" sizes="16x16"><link rel="apple-touch-icon" sizes="180x180" href="/apple.png"><link rel="icon" type="image/svg+xml" href="/icon.svg"><script type="application/ld+json">{"@type":"Organization","logo":"https://exemple.fr/logo.png"}</script><img alt="Logo" src="/w.png">`;
    expect(logoCandidates(html, new URL("https://exemple.fr/"))).toEqual(["https://exemple.fr/apple.png", "https://exemple.fr/icon.svg", "https://exemple.fr/logo.png", "https://exemple.fr/w.png", "https://exemple.fr/fav-16.png", "https://exemple.fr/favicon.ico"]);
  });

  it("refuse les adresses internes", async () => {
    const { getDb, schema } = await import("@/server/db/client");
    const { refreshLogo } = await import("@/server/modules/logo");
    const db = await getDb();
    const [d] = await db.select().from(schema.deals).where(eq(schema.deals.slug, "oriel"));
    await db.update(schema.deals).set({ website: base }).where(eq(schema.deals.id, d.id));
    delete process.env.WORMS_LOGO_ALLOW_PRIVATE;
    await expect(refreshLogo(d.id)).rejects.toThrow("Adresse interne refusée");
  });

  it("télécharge la meilleure icône, la conserve et la sert depuis Worms", async () => {
    process.env.WORMS_LOGO_ALLOW_PRIVATE = "1";
    const { getDb, schema } = await import("@/server/db/client");
    const { refreshLogo } = await import("@/server/modules/logo");
    const { storage } = await import("@/server/storage");
    const db = await getDb();
    const [d] = await db.select().from(schema.deals).where(eq(schema.deals.slug, "oriel"));
    await db.update(schema.deals).set({ website: `${base}/moved` }).where(eq(schema.deals.id, d.id));
    const url = await refreshLogo(d.id);
    expect(url).toMatch(new RegExp(`^/api/logos/${d.id}\\?f=png&v=`));
    expect((await storage.get(`logos/${d.id}.png`)).readUInt32BE(16)).toBe(180);
    const [after] = await db.select().from(schema.deals).where(eq(schema.deals.id, d.id));
    expect(after.logoUrl).toBe(url);
  });

  it("se contente du favicon s'il n'y a rien de mieux, et le dit quand il n'y a rien", async () => {
    const { getDb, schema } = await import("@/server/db/client");
    const { refreshLogo } = await import("@/server/modules/logo");
    const db = await getDb();
    const [d] = await db.select().from(schema.deals).where(eq(schema.deals.slug, "oriel"));
    await db.update(schema.deals).set({ website: `${base}/bare` }).where(eq(schema.deals.id, d.id));
    expect(await refreshLogo(d.id)).toMatch(/f=png/);
    await db.update(schema.deals).set({ website: "" }).where(eq(schema.deals.id, d.id));
    await expect(refreshLogo(d.id)).rejects.toThrow("Aucun site");
    process.env.WORMS_LOGO_FETCH = "0";
    await expect(refreshLogo(d.id)).rejects.toThrow("désactivée");
    delete process.env.WORMS_LOGO_FETCH;
  });
});
