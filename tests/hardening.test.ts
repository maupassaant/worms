/** Durcissements issus de la revue : compte invité. */
import { beforeAll, describe, expect, it } from "vitest";

process.env.WORMS_DB = "memory";
delete process.env.ANTHROPIC_API_KEY;

type U = { id: string; role: string; name: string; email: string; title: string };
const users: Record<string, U> = {};
let client: typeof import("../src/server/db/client");

beforeAll(async () => {
  client = await import("../src/server/db/client");
  const db = await client.getDb();
  for (const u of await db.select().from(client.schema.users)) users[u.role] = { id: u.id, role: u.role, name: u.name, email: u.email, title: u.title };
}, 120_000);

describe("durcissements", () => {
  it("le compte invité n'écrit rien", async () => {
    const { requireTeam } = await import("../src/server/auth");
    expect(() => requireTeam(users.invite as never)).toThrow("Réservé à l'équipe");
    expect(requireTeam(users.associate as unknown as import("../src/server/auth").SessionUser).id).toBe(users.associate.id);
  });
});
