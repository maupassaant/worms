/**
 * Stockage des fichiers. Interface volontairement minimale (put / get) pour pouvoir
 * brancher un stockage objet compatible S3 sans toucher au reste : seule cette
 * implémentation, sur disque local, est fournie en V1.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { STORAGE_DIR } from "./env";

const safe = (p: string) => {
  const full = path.resolve(STORAGE_DIR, p);
  if (!full.startsWith(STORAGE_DIR + path.sep)) throw new Error("Chemin de stockage invalide");
  return full;
};

export const storage = {
  async put(key: string, data: Buffer): Promise<string> {
    const full = safe(key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, data);
    return key;
  },
  async get(key: string): Promise<Buffer> {
    return fs.readFile(safe(key));
  },
};
