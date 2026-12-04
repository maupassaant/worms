import { describe, expect, it } from "vitest";

process.env.WORMS_DB = "memory";
delete process.env.ANTHROPIC_API_KEY;

describe("thèse du fonds", async () => {
  const { getThesis, saveProfile, thesisText } = await import("../src/server/modules/thesis");

  it("enregistre le profil et le passe aux analyses", async () => {
    const t = await getThesis();
    await saveProfile({ ticket: { minMEUR: 20, maxMEUR: 60, arrMinMEUR: 10 }, stages: { from: "C", to: "E" }, role: "lead", themes: ["energie", "industrie"], geographies: ["france", "afrique"], answers: { ...Object.fromEntries(t.questions.map((q) => [q.key, q.answer])), choisir: "Un siège au board et un réseau d'industriels.", inconnue: "ignorée" } });
    const u = await getThesis();
    expect(u.stages).toEqual({ from: "C", to: "E" });
    expect(u.updatedAt).not.toBeNull();
    expect(thesisText(u)).toContain("Secteurs : Énergie, Industrie.");
    const text = thesisText(u);
    expect(text).toContain("Tour : Séries C à E et plus, de 20 à 60 M€, en lead ; ARR minimal attendu : 10 M€.");
    expect(text).toContain("Pourquoi une société choisirait-elle ce fonds ? Un siège au board et un réseau d'industriels.");
    expect(text).toContain("Géographies : France, Afrique.");
    expect(text).not.toContain("ignorée");
  });

  it("garde un secteur ajouté par le fonds et le passe aux analyses", async () => {
    const t = await getThesis();
    const base = { ticket: t.ticket, stages: t.stages, role: t.role, answers: {} };
    await saveProfile({ ...base, themes: ["spatial", "Space & Defense tech"], extraThemes: ["Space & Defense tech"] });
    const u = await getThesis();
    expect(u.extraThemes).toEqual(["Space & Defense tech"]);
    expect(thesisText(u)).toContain("Secteurs : Spatial, Space & Defense tech.");
    await expect(saveProfile({ ...base, themes: ["Hors liste"], extraThemes: [] })).rejects.toThrow("Secteur inconnu");
  });

  it("refuse des bornes incohérentes", async () => {
    const base = { ticket: { minMEUR: 10, maxMEUR: 20, arrMinMEUR: 5 }, stages: { from: "B", to: "D" }, role: "both", themes: [], answers: {} };
    await expect(saveProfile({ ...base, ticket: { minMEUR: 30, maxMEUR: 20, arrMinMEUR: 5 } })).rejects.toThrow("ticket minimal");
    await expect(saveProfile({ ...base, stages: { from: "D", to: "B" } })).rejects.toThrow("série");
    await expect(saveProfile({ ...base, geographies: ["lune"] })).rejects.toThrow("Zone inconnue");
    await expect(saveProfile({ ...base, themes: ["casino"] })).rejects.toThrow();
  });
});
