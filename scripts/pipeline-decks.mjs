// Génère les decks des fiches de dealflow d'exemple (PDF) : node scripts/pipeline-decks.mjs
// Sociétés et chiffres inventés pour la démonstration ; toute ressemblance avec une société existante est fortuite.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const PDFDocument = require("pdfkit");

export const DECKS = [
  { slug: "strata-twin", name: "Strata Twin", round: "Série B de 25 M€", city: "Nantes, France", tagline: "Jumeau numérique des bâtiments tertiaires : capteurs, modèle thermique et plan de rénovation chiffré.", slides: [
    ["Le problème", ["Le décret tertiaire impose -40 % de consommation d'ici 2030 aux bureaux de plus de 1 000 m².", "Les propriétaires décident de travaux sans mesure fine : audits ponctuels, tableurs, retours d'expérience."]],
    ["Le produit", ["Capteurs posés en une journée, modèle thermique calibré en quatre semaines.", "Plan de rénovation chiffré lot par lot, avec le gain attendu et le temps de retour."]],
    ["Traction", ["62 bâtiments suivis pour 9 foncières.", "Revenu récurrent annuel de 3,4 M€ à fin septembre 2026."]],
    ["Le tour", ["Série B de 25 M€.", "Recrutement de l'équipe data, ouverture de l'Allemagne."]],
  ] },
  { slug: "nereus-labs", name: "Nereus Labs", round: "Série B de 18 M€", city: "Toulouse, France", tagline: "Capteurs acoustiques et modèles d'apprentissage qui localisent les fuites des réseaux d'eau, vendus en SaaS aux régies.", slides: [
    ["Le problème", ["Un litre d'eau potable sur cinq est perdu en fuites avant d'arriver au robinet.", "Les régies cherchent les fuites à l'oreille, rue par rue."]],
    ["Le produit", ["Des capteurs acoustiques posés sur les vannes, un modèle qui localise la fuite à cinq mètres près.", "Abonnement par kilomètre de réseau suivi."]],
    ["Traction", ["31 régies clientes, 4 200 km de réseau suivis.", "Revenu récurrent annuel de 2,6 M€."]],
    ["Le tour", ["Série B de 18 M€.", "Industrialisation des capteurs, déploiement en Espagne et en Italie."]],
  ] },
  { slug: "furrow-ai", name: "Furrow AI", round: "Série B de 20 M€", city: "Reims, France", tagline: "Recommandations d'azote parcelle par parcelle à partir d'images satellite, en API pour les coopératives.", slides: [
    ["Le problème", ["L'azote est le premier poste de coût et la première source d'émissions d'une exploitation céréalière.", "Les doses restent uniformes sur des parcelles hétérogènes."]],
    ["Le produit", ["Une API qui renvoie, pour chaque parcelle, la dose à apporter et la date.", "Intégrée aux outils des coopératives : l'agriculteur ne change pas d'application."]],
    ["Traction", ["11 coopératives clientes, 1,1 million d'hectares couverts.", "Revenu récurrent annuel de 2,9 M€."]],
    ["Le tour", ["Série B de 20 M€.", "Nouvelles cultures (colza, maïs), ouverture de la Pologne."]],
  ] },
  { slug: "thermion", name: "Thermion", round: "Série C de 40 M€", city: "Lille, France", tagline: "Logiciel de pilotage de pompes à chaleur industrielles qui récupèrent la chaleur fatale, facturé au MWh.", slides: [
    ["Le problème", ["Un tiers de l'énergie consommée par l'industrie part en chaleur perdue.", "Les pompes à chaleur industrielles existent ; leur pilotage fin manque."]],
    ["Le produit", ["Un logiciel qui pilote les pompes à chaleur selon la production et le prix de l'énergie.", "Le client paie au MWh récupéré, sans investissement initial."]],
    ["Traction", ["24 sites industriels équipés, 96 GWh récupérés en 2025.", "Revenu de 8,2 M€ en 2025."]],
    ["Le tour", ["Série C de 40 M€.", "Financement des installations, équipe commerciale en Allemagne."]],
  ] },
  { slug: "routeline-health", name: "Routeline Health", round: "Série B de 22 M€", city: "Rennes, France", tagline: "Planification des tournées de soins à domicile par optimisation sous contraintes, en SaaS.", slides: [
    ["Le problème", ["Les soignants à domicile passent jusqu'à 30 % de leur temps sur la route.", "Les plannings se font à la main, chaque matin, sous contrainte de dernière minute."]],
    ["Le produit", ["Un moteur d'optimisation qui construit les tournées en respectant les compétences, les horaires et la continuité des soins.", "Replanification en direct en cas d'absence."]],
    ["Traction", ["180 structures clientes, 9 000 soignants planifiés chaque jour.", "Revenu récurrent annuel de 4,1 M€."]],
    ["Le tour", ["Série B de 22 M€.", "Mesure d'impact, intégration aux logiciels de soins, Belgique et Suisse."]],
  ] },
  { slug: "kelpwise", name: "Kelpwise", round: "Série A de 12 M€", city: "Brest, France", tagline: "Films d'emballage alimentaire à base d'algues, compostables à domicile, produits sur lignes existantes.", slides: [["Le problème", ["Les films plastiques d'emballage alimentaire ne se recyclent pas.", "Les alternatives compostables exigent un compostage industriel."]], ["Le produit", ["Un film à base d'algues, compostable à domicile en douze semaines.", "Produit sur les lignes d'extrusion des emballeurs, sans investissement."]], ["Traction", ["Trois industriels en production pilote.", "Revenu de 0,9 M€ en 2025."]], ["Le tour", ["Série A de 12 M€.", "Première ligne de production en propre."]]] },
  { slug: "ampwell", name: "Ampwell", round: "Série B de 28 M€", city: "Paris, France", tagline: "Logiciel d'arbitrage qui pilote les batteries stationnaires sur les marchés de l'électricité.", slides: [["Le problème", ["Les batteries stationnaires se multiplient ; leur rentabilité dépend du pilotage.", "Les exploitants arbitrent à la main entre services réseau et marché de gros."]], ["Le produit", ["Un logiciel qui optimise chaque quart d'heure entre les marchés.", "Rémunéré en part des revenus générés."]], ["Traction", ["1,2 GWh de batteries pilotées dans quatre pays.", "Revenu de 6,4 M€ en 2025."]], ["Le tour", ["Série B de 28 M€.", "Ouverture de l'Italie et de la Pologne."]]] },
  { slug: "facadeo", name: "Facadeo", round: "Série B de 20 M€", city: "Strasbourg, France", tagline: "Façades isolantes préfabriquées, dessinées à partir d'un relevé laser du bâtiment existant.", slides: [["Le problème", ["La rénovation thermique des logements collectifs avance trop lentement.", "Les chantiers d'isolation par l'extérieur durent des mois en site occupé."]], ["Le produit", ["Un relevé laser du bâtiment, des panneaux fabriqués en usine sur mesure.", "Pose en deux semaines par immeuble."]], ["Traction", ["1 900 logements rénovés pour six bailleurs.", "Revenu de 11 M€ en 2025."]], ["Le tour", ["Série B de 20 M€.", "Deuxième usine, dans le Grand Est."]]] },
  { slug: "soilsense", name: "Soilsense", round: "Série A de 9 M€", city: "Montpellier, France", tagline: "Sondes de sol connectées et modèle d'irrigation pour la viticulture et l'arboriculture.", slides: [["Le problème", ["Les sécheresses rendent l'irrigation des vignes et vergers indispensable.", "Les apports d'eau se décident sans mesure de l'humidité du sol."]], ["Le produit", ["Des sondes à trois profondeurs et une recommandation d'irrigation quotidienne.", "Abonnement par hectare."]], ["Traction", ["4 800 hectares équipés.", "Revenu récurrent annuel de 1,3 M€."]], ["Le tour", ["Série A de 9 M€.", "Espagne et Portugal."]]] },
  { slug: "carebridge", name: "Carebridge", round: "Série B de 24 M€", city: "Lyon, France", tagline: "Télésurveillance à domicile des patients insuffisants cardiaques, remboursée par l'Assurance maladie.", slides: [["Le problème", ["L'insuffisance cardiaque est la première cause d'hospitalisation après 65 ans.", "Les décompensations se repèrent trop tard."]], ["Le produit", ["Balance et tensiomètre connectés, alertes triées par des infirmières.", "Activité remboursée dans le droit commun."]], ["Traction", ["14 000 patients suivis, 120 cardiologues prescripteurs.", "Revenu de 7,8 M€ en 2025."]], ["Le tour", ["Série B de 24 M€.", "Extension à la BPCO et à l'Allemagne."]]] },
  { slug: "hydrolytic", name: "Hydrolytic", round: "Série C de 50 M€", city: "Grenoble, France", tagline: "Électrolyseurs compacts qui produisent l'hydrogène sur le site industriel qui le consomme.", slides: [["Le problème", ["L'industrie consomme de l'hydrogène produit à partir de gaz fossile.", "Le transport d'hydrogène bas carbone coûte cher."]], ["Le produit", ["Un électrolyseur conteneurisé de 5 MW, installé sur site.", "Vendu avec un contrat de maintenance de dix ans."]], ["Traction", ["Neuf unités installées, carnet de commandes de 68 M€.", "Revenu de 21 M€ en 2025."]], ["Le tour", ["Série C de 50 M€.", "Industrialisation de la production des cellules."]]] },
  { slug: "fleetzero", name: "Fleetzero", round: "Série A de 14 M€", city: "Nantes, France", tagline: "Logiciel de recharge des flottes d'utilitaires électriques : planning, puissance et facturation.", slides: [["Le problème", ["Les flottes d'utilitaires s'électrifient plus vite que les dépôts ne s'équipent.", "La puissance disponible limite le nombre de véhicules rechargés la nuit."]], ["Le produit", ["Un logiciel qui planifie la recharge selon les tournées et la puissance du site.", "Abonnement par point de charge."]], ["Traction", ["3 100 points de charge pilotés pour 40 flottes.", "Revenu récurrent annuel de 2,2 M€."]], ["Le tour", ["Série A de 14 M€.", "Belgique et Pays-Bas."]]] },
  { slug: "mycelia-works", name: "Mycelia Works", round: "Série A de 10 M€", city: "Bordeaux, France", tagline: "Panneaux isolants en mycélium cultivé sur coproduits agricoles, pour la construction et la rénovation.", slides: [["Le problème", ["Les isolants courants sont d'origine fossile ou très énergivores à produire.", "Les isolants biosourcés manquent de volume et de certification."]], ["Le produit", ["Des panneaux en mycélium cultivés en sept jours sur des coproduits agricoles.", "Avis technique obtenu en 2026."]], ["Traction", ["Deux distributeurs nationaux référencés.", "Revenu de 1,1 M€ en 2025."]], ["Le tour", ["Série A de 10 M€.", "Première usine de 40 000 m³ par an."]]] },
];

export function deckPdf(d) {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: [960, 540], margin: 64, info: { Title: `${d.name} — deck ${d.round}` } });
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
    slide(d.name, [d.tagline, d.city, d.round], true);
    for (const [t, ls] of d.slides) slide(t, ls);
    doc.end();
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = "demo/samples/pipeline";
  fs.mkdirSync(dir, { recursive: true });
  for (const d of DECKS) fs.writeFileSync(path.join(dir, `${d.name.replace(/\s+/g, "-")}-DECK.pdf`), await deckPdf(d));
  console.log(`${DECKS.length} decks écrits dans ${dir}`);
}
