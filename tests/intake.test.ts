import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { parseDocument } from "@/server/ingest/parse";
import { nameFromFilename, readDeck } from "@/lib/intake";

describe("lecture d'un deck à l'ajout d'une startup", () => {
  it("lit le nom, le site, le secteur, la ville et le tour, avec leur page", async () => {
    const parsed = await parseDocument(fs.readFileSync("demo/samples/Torvik-Robotics-DECK.pdf"), "Torvik-Robotics-DECK.pdf");
    const f = readDeck(parsed.pages, "Torvik-Robotics-DECK.pdf");
    expect(f.name).toMatchObject({ value: "Torvik Robotics", page: 1 });
    expect(f.website).toMatchObject({ value: "https://www.torvik-robotics.example", page: 1 });
    expect(f.tagline?.value).toBe("Pinces robotisées adaptatives pour l'industrie agroalimentaire");
    expect(f.theme?.value).toBe("industrie");
    expect(f.city).toMatchObject({ value: "Grenoble", page: 1 });
    expect(f.round).toMatchObject({ value: "Série A", page: 5 });
    expect(f.amount).toMatchObject({ value: "12", page: 5 });
  });

  it("ne devine rien hors du texte", () => {
    const f = readDeck([{ text: "Bonjour" }], "document.pdf");
    expect(f.website).toBeUndefined();
    expect(f.round).toBeUndefined();
    expect(f.theme).toBeUndefined();
    expect(nameFromFilename("Prensilia-DECK.pdf")).toBe("Prensilia");
    expect(nameFromFilename("acme_pitch_serie_b_2026.pptx")).toBe("acme");
  });
});
