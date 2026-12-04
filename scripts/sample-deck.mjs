// Génère un deck fictif (PDF) pour essayer « Ajouter une startup » : node scripts/sample-deck.mjs [sortie.pdf]
// Société inventée pour la démonstration ; toute ressemblance avec une société existante est fortuite.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const PDFDocument = require("pdfkit");

export function sampleDeck() {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: [960, 540], margin: 64, info: { Title: "Torvik Robotics — deck Série A" } });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    const slide = (title, lines, first = false) => {
      if (!first) doc.addPage();
      doc.rect(0, 0, 960, 540).fill("#111111");
      doc.fillColor("#f04e23").rect(64, 64, 40, 4).fill();
      doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(first ? 44 : 30).text(title, 64, 92, { width: 832 });
      doc.moveDown(0.8).font("Helvetica").fontSize(first ? 20 : 17).fillColor("#d8d8d8");
      for (const l of lines) doc.text(l, { width: 832 }).moveDown(0.5);
    };
    slide("Torvik Robotics", ["Pinces robotisées adaptatives pour l'industrie agroalimentaire", "www.torvik-robotics.example", "Grenoble, France"], true);
    slide("Pourquoi maintenant", ["Les usines agroalimentaires manquent de bras : 40 000 postes non pourvus en France.", "Les robots actuels ne savent pas saisir des produits fragiles et variables.", "L'automatisation des lignes de conditionnement reste à moins de 20 %."]);
    slide("Produit", ["Une pince souple et un logiciel de vision qui apprennent un nouveau produit en dix exemples.", "Installée sur les robots industriels existants, sans changer la ligne."]);
    slide("Traction", ["14 usines clientes, 1,9 M€ de revenu récurrent annuel.", "Rétention nette de 128 %."]);
    slide("Levée", ["Série A de 12 M€ pour ouvrir l'Allemagne et l'Italie.", "Contact : fondateurs@torvik-robotics.example"]);
    doc.end();
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = process.argv[2] ?? "demo/samples/Torvik-Robotics-DECK.pdf";
  fs.writeFileSync(out, await sampleDeck());
  console.log(`deck d'exemple écrit : ${out}`);
}
