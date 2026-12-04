import { randomUUID, createHash } from "node:crypto";

export const newId = (prefix = "") => (prefix ? `${prefix}_` : "") + randomUUID().replace(/-/g, "").slice(0, 20);
export const sha256 = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
export const sleep = (ms: number) => (ms > 0 ? new Promise<void>((r) => setTimeout(r, ms)) : Promise.resolve());

export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/** Erreur dont le message peut être montré tel quel à l'utilisateur. */
export class UserError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
