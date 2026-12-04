/** Boîte du fonds : chaque email est rangé par ce qu'il apporte. */
import { describe, expect, it } from "vitest";
import { classifyEmail, deckRequest, firstName, needsHandling, replyMailto } from "@/lib/inbox";

const pdf = [{ filename: "Deck.pdf", supported: true }];

describe("classement des emails", () => {
  it("un deck d'une société inconnue ouvre un dossier", () => {
    expect(classifyEmail({ subject: "Calcine : Série A", body: "", attachments: pdf, deal: null })).toBe("deck");
  });
  it("une pièce reconnue va à son dossier ; un reporting est reconnu comme tel", () => {
    expect(classifyEmail({ subject: "Revue des crédits", body: "", attachments: pdf, deal: { stage: "dd" } })).toBe("piece");
    expect(classifyEmail({ subject: "Reporting investisseurs T3 2026", body: "", attachments: [{ filename: "R.xlsx", supported: true }], deal: { stage: "dd" } })).toBe("reporting");
  });
  it("une société refusée qui écrit à nouveau est signalée", () => {
    expect(classifyEmail({ subject: "Nos chiffres", body: "", attachments: pdf, deal: { stage: "passed" } })).toBe("retour");
  });
  it("une présentation sans pièce jointe reste à traiter ; une lettre d'information est classée", () => {
    const intro = classifyEmail({ subject: "Présentation : Nuvola", body: "Je vous présente Sofia.", attachments: [], deal: null });
    const info = classifyEmail({ subject: "Cette semaine", body: "Votre lettre hebdomadaire. Aucun dossier dans ce message.", attachments: [], deal: null });
    expect([intro, needsHandling(intro)]).toEqual(["intro", true]);
    expect([info, needsHandling(info)]).toEqual(["info", false]);
  });
  it("une pièce jointe illisible ne compte pas comme un deck", () => {
    expect(classifyEmail({ subject: "Photo", body: "", attachments: [{ filename: "a.zip", supported: false }], deal: null })).toBe("info");
  });
  it("la demande de deck est un gabarit, adressée par le prénom", () => {
    expect(firstName("Julien Marchal")).toBe("Julien");
    expect(deckRequest("Julien Marchal", "Sacha Morin")).toContain("Bonjour Julien,");
    expect(replyMailto("a@b.example", "Présentation", "x")).toContain("subject=Re%3A%20Pr%C3%A9sentation");
  });
});
