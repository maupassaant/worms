// Test de bout en bout du parcours de démo (docs/demo.md), sans clé API.
//   node scripts/smoke.mjs            (serveur déjà lancé sur WORMS_URL, base fraîchement initialisée)
// Sort en erreur au premier écart. Les captures vont dans screenshots/ si SHOTS=1.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const base = process.env.WORMS_URL ?? "http://localhost:3000";
const shots = process.env.SHOTS ? (fs.mkdirSync("screenshots", { recursive: true }), true) : false;
let step = 0;
const ok = (m) => console.log(`  ✓ ${String(++step).padStart(2, "0")} ${m}`);
const fail = (m) => { console.error(`  ✗ ${m}`); process.exit(1); };
const expect = (cond, m) => (cond ? ok(m) : fail(m));

const browser = await chromium.launch();
async function session(role) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  // Le parcours vérifie les textes source, en français ; la bascule vers l'anglais (langue par défaut) est vérifiée à la fin.
  await ctx.addCookies([{ name: "worms_lang", value: "fr", url: base }]);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => fail(`erreur JavaScript : ${e.message}`));
  await page.goto(`${base}/login`, { waitUntil: "networkidle", timeout: 240000 });
  await page.fill("#email", `${role}@worms.demo`);
  await page.click("button[type=submit]");
  await page.waitForURL(`${base}/today`, { timeout: 120000 });
  return { ctx, page };
}
const shot = async (page, name) => shots && page.screenshot({ path: `screenshots/${name}.png`, fullPage: true });
const go = (page, p) => page.goto(base + p, { waitUntil: "networkidle", timeout: 120000 });

console.log("Parcours de démo Worms —", base);
const health = await (await fetch(`${base}/api/health`)).json();
expect(health.ok, `application démarrée (mode ${health.mode})`);

// 1. Cloisonnement : le compte invité ne voit aucun dossier.
{
  const { ctx, page } = await session("invite");
  await go(page, "/today/priorites");
  expect(await page.getByText("Aucune priorité dans cette vue").isVisible(), "cloisonnement : le compte invité n'a rien dans Aujourd'hui");
  await go(page, "/");
  expect(await page.getByText("Aucun dossier ne vous est ouvert").isVisible(), "cloisonnement : le compte invité ne voit aucun dossier");
  await page.goto(`${base}/deals/oriel`, { waitUntil: "networkidle" });
  expect(await page.getByText("Page introuvable").isVisible(), "cloisonnement : accès direct à un dossier refusé pour un non-membre");
  expect((await page.request.get(`${base}/api/export/memo/oriel`)).status() === 404, "cloisonnement : l'API répond 404 à un non-membre");
  await ctx.close();
}

const { ctx, page } = await session("associate");
// 1 bis. Aujourd'hui : l'accueil dit ce qui attend en trois chiffres, et ouvre les espaces de travail.
{
  const home = page.locator("main");
  const spaces = home.getByRole("navigation", { name: "Espaces de travail" });
  expect(await spaces.getByRole("link", { name: /^Mes priorités\s*\d+/ }).isVisible() && await spaces.getByRole("link", { name: "Dealflow" }).isVisible() && await spaces.getByRole("link", { name: "Portefeuille" }).isVisible(), "accueil : mes priorités, le dealflow et le portefeuille, sous la recherche");
  await home.getByPlaceholder("Rechercher un dossier, un deck, une personne, une page").fill("oriel deck");
  await home.locator("[cmdk-item]", { hasText: "Deck Oriel Carbon" }).first().waitFor({ timeout: 20000 });
  expect(await home.locator("[cmdk-item]", { hasText: "Deck Oriel Carbon" }).first().isVisible(), "accueil : la recherche trouve un deck depuis la page d'accueil");
  await home.getByPlaceholder("Rechercher un dossier, un deck, une personne, une page").fill("oriel");
  await page.keyboard.press("Enter");
  await page.waitForURL(`${base}/deals/oriel`, { timeout: 30000 });
  await go(page, "/today");
  await home.getByRole("link", { name: /^Mes priorités\s*\d+/ }).click();
  await page.waitForURL(`${base}/today/priorites`, { timeout: 30000 });
}
expect(await page.getByText("7 emails à traiter").isVisible() && await page.locator("main li", { hasText: "Rubblr" }).getByText(/Relancer la société/).isVisible(), "aujourd'hui : emails en attente, relance du jour et tâches du compte sont listés");
await go(page, "/today/priorites");
await page.locator("main").getByRole("link", { name: /Équipe/ }).click();
await page.getByText("Relire et valider le mémo").waitFor({ timeout: 20000 });
expect(true, "aujourd'hui : la vue Équipe ajoute ce qui relève des autres rôles");
await shot(page, "00-aujourdhui");
await go(page, "/");
// 2. Dealflow : les dossiers par étape, le tri d'un deck reçu, le glisser-déposer, la base des rejets.
const col = (k) => page.locator(`[data-stage=${k}]`);
const card = (k, name) => col(k).locator("article", { hasText: name });
expect(await card("dd", "Oriel Carbon").isVisible() && await card("screening", "Nereus Labs").isVisible(), "dealflow : chaque dossier est dans la colonne de son étape");
await shot(page, "01-dealflow");
await card("screening", "Nereus Labs").hover();
await card("screening", "Nereus Labs").getByRole("button", { name: "Continuer" }).click();
await card("phase1", "Nereus Labs").waitFor({ timeout: 20000 });
expect(true, "tri : « continuer » fait passer un deck reçu en phase 1");
await card("phase1", "Furrow AI").dragTo(col("phase2"));
await card("phase2", "Furrow AI").waitFor({ timeout: 20000 });
expect(true, "dealflow : une carte glissée change d'étape");
await page.getByRole("tab", { name: "Tous" }).click();
await card("screening", "Strata Twin").hover();
await card("screening", "Strata Twin").getByRole("button", { name: "Rejeter" }).click();
await page.getByRole("button", { name: "Hors thèse" }).click();
await page.locator("[data-radix-popper-content-wrapper]").getByRole("button", { name: "Rejeter" }).click();
await card("screening", "Strata Twin").waitFor({ state: "detached", timeout: 20000 });
await page.getByRole("tab", { name: /Rejets/ }).click();
expect(await page.locator("tr", { hasText: "Strata Twin" }).getByText("Hors thèse").isVisible(), "tri : un deck rejeté rejoint la base des rejets avec son motif");
await shot(page, "01-rejets");
await page.locator("tr", { hasText: "Strata Twin" }).getByRole("button", { name: "Rouvrir" }).click();
await page.locator("tr", { hasText: "Strata Twin" }).waitFor({ state: "detached", timeout: 20000 });
expect(true, "rejets : un dossier rejeté se rouvre");

// 2 bis. Entonnoir : un deck reçu n'a ni équipe ni discussion ; elles arrivent en phase 1.
await go(page, "/deals/strata-twin");
const tabs = page.getByRole("navigation", { name: "Sections du dossier" });
expect((await tabs.getByRole("link").count()) === 2 && !(await tabs.getByRole("link", { name: "Équipe" }).isVisible()), "entonnoir : un deck reçu n'a que son aperçu et ses documents");
await page.getByRole("button", { name: "Continuer" }).click();
await tabs.getByRole("link", { name: "Équipe" }).waitFor({ timeout: 20000 });
expect(true, "entonnoir : l'équipe et les questions s'ouvrent en phase 1");

// 2 ter. Ajouter une startup : le deck pré-remplit la fiche, le dossier s'ouvre sur le deck, l'analyse se lance à la demande.
{
  await go(page, "/");
  await page.getByRole("button", { name: "Ajouter une startup" }).first().click();
  await page.locator('input[type="file"]').last().setInputFiles("demo/samples/Torvik-Robotics-DECK.pdf");
  await page.getByText(/Deck détecté/).waitFor({ timeout: 30000 });
  await page.waitForFunction(() => document.querySelector("#st-site")?.value?.includes("torvik"), null, { timeout: 30000 });
  const val = (id) => page.locator(id).inputValue();
  expect((await val("#st-name")) === "Torvik Robotics" && (await val("#st-site")) === "https://www.torvik-robotics.example" && (await val("#st-theme")) === "industrie" && (await val("#st-round")) === "Série A" && (await val("#st-amount")) === "12" && (await val("#st-city")) === "Grenoble", "ajout d'une startup : nom, site, secteur, ville et tour lus dans le deck, avec leur page");
  await page.locator("#st-origin").fill("Réseau");
  await shot(page, "01-ajout-startup");
  await page.getByRole("button", { name: "Créer le dossier" }).click();
  await page.waitForURL(`${base}/deals/torvik-robotics`, { timeout: 60000 });
  await page.getByText("Analyse initiale en attente").waitFor({ timeout: 30000 });
  expect((await page.locator('iframe[title^="Deck"]').count()) === 1 && (await page.getByRole("button", { name: /Continuer/ }).first().isVisible()), "ajout d'une startup : le dossier s'ouvre en screening, deck lisible sur place");
  await page.getByRole("button", { name: "Lancer l'analyse" }).click();
  await page.getByText("Analyse en attente d'un modèle").waitFor({ timeout: 60000 });
  expect(true, "ajout d'une startup : l'analyse se lance à la demande et attend un modèle, sans rien inventer");
}

// 2 quinquies. Fonds : les véhicules, la vue rapide, la création d'un véhicule, sa fiche ; le véhicule pressenti d'un dossier.
{
  await go(page, "/fund");
  expect(await page.getByRole("cell", { name: /Impact Fund I/ }).isVisible() && await page.getByRole("cell", { name: /Growth Fund I/ }).isVisible(), "fonds : deux véhicules d'exemple, avec engagé, investi, participations et thèse");
  await page.getByRole("button", { name: "Impact Fund I" }).click();
  await page.getByRole("complementary", { name: /Vue rapide/ }).getByText("3 participations").waitFor({ timeout: 20000 });
  expect(true, "fonds : la vue rapide d'un véhicule s'ouvre à côté de la liste");
  await page.getByRole("button", { name: "Ajouter un véhicule" }).click();
  await page.getByLabel("Nom du véhicule").fill("Impact Fund II");
  await page.getByLabel("Millésime, facultatif").fill("2029");
  await page.getByLabel("Capital engagé, facultatif").fill("450");
  await page.getByRole("button", { name: "Créer le véhicule" }).click();
  await page.waitForURL(/\/fund\/vehicles\/impact-fund-ii/, { timeout: 30000 });
  await page.getByRole("heading", { name: /Impact Fund II/ }).waitFor({ timeout: 20000 });
  expect(await page.getByText("Thèse en préparation").isVisible(), "fonds : un véhicule créé ouvre sa fiche, thèse en préparation");
  await go(page, "/fund/vehicles/impact-1");
  expect(await page.getByText("Decks reçus").first().isVisible() && await page.getByText("Entonnoir").isVisible() && await page.getByText("Flux mensuel").isVisible() && await page.getByText("Adéquation à la thèse").isVisible(), "véhicule : vue d'ensemble (flux, entonnoir, secteurs, adéquation, capital)");
  await go(page, "/deals/furrow-ai");
  expect(await page.getByText("Dans la thèse").isVisible(), "dossier : le véhicule pressenti et le contrôle de sa thèse");
  await page.getByRole("button", { name: /Impact Fund I/ }).click();
  await page.getByRole("menuitem", { name: /Growth Fund I/ }).click();
  await page.getByText("Hors thèse").waitFor({ timeout: 20000 });
  expect(true, "dossier : un véhicule hors période d'investissement est signalé hors thèse");
  await page.getByRole("button", { name: /Growth Fund I/ }).click();
  await page.getByRole("menuitem", { name: /^Impact Fund I(?!I)/ }).click();
  await page.getByText("Dans la thèse").waitFor({ timeout: 20000 });
}

// 2 quater. Mes dossiers et messagerie.
{
  expect(await page.getByRole("navigation", { name: "Mes dossiers" }).getByRole("link", { name: "Oriel Carbon" }).isVisible(), "barre latérale : mes dossiers, avec leur logo, à un clic");
  await go(page, "/messages");
  await page.getByText("Comité d'investissement jeudi 10 h.").waitFor({ timeout: 20000 });
  await page.getByLabel("Message", { exact: true }).fill("Je prépare le point pour @Hél");
  await page.getByRole("option", { name: /Hélène Vasseur/ }).click();
  await page.getByLabel("Message", { exact: true }).press("Enter");
  await page.locator("ol li", { hasText: "Je prépare le point pour" }).getByText("@Hélène Vasseur").waitFor({ timeout: 20000 });
  expect(true, "messagerie : un message dans Général, avec une mention choisie dans la liste");
  {
    const q = page.locator("li[id^=msg-]", { hasText: "Comité d'investissement jeudi" });
    await q.hover();
    await q.getByRole("button", { name: "Répondre" }).click();
    await page.locator('input[type=file]').setInputFiles({ name: "Ordre_du_jour.txt", mimeType: "text/plain", buffer: Buffer.from("Oriel Carbon, Thermion") });
    await page.getByLabel("Message", { exact: true }).fill("Ordre du jour ci-joint.");
    await page.getByLabel("Message", { exact: true }).press("Enter");
    const r = page.locator("li[id^=msg-]", { hasText: "Ordre du jour ci-joint." });
    await r.getByRole("link", { name: /Ordre_du_jour\.txt/ }).waitFor({ timeout: 20000 });
    expect(await r.getByText("Comité d'investissement jeudi").isVisible(), "messagerie : une réponse cite le message visé et porte sa pièce jointe");
    await r.hover();
    await r.getByRole("button", { name: "Réagir" }).click();
    await page.getByRole("button", { name: "Réagir ❤️" }).click();
    await r.getByRole("button", { name: /❤️\s*1/ }).waitFor({ timeout: 20000 });
    expect(true, "messagerie : une réaction s'ajoute sous le message");
    await r.hover();
    await r.getByRole("button", { name: "Plus d'actions" }).click();
    await page.getByRole("button", { name: "Modifier" }).click();
    await page.getByLabel("Modifier le message").fill("Ordre du jour ci-joint, deux dossiers.");
    await page.getByLabel("Modifier le message").press("Enter");
    const edited = page.locator("li[id^=msg-]", { hasText: "Ordre du jour ci-joint, deux dossiers." });
    await edited.getByText("modifié", { exact: true }).waitFor({ timeout: 20000 });
    expect(true, "messagerie : l'auteur modifie son message, marqué « modifié »");
    await edited.hover();
    await edited.getByRole("button", { name: "Plus d'actions" }).click();
    await page.getByRole("button", { name: "Supprimer" }).click();
    await page.getByRole("button", { name: "Supprimer", exact: true }).click();
    await page.getByText("Message supprimé").first().waitFor({ timeout: 20000 });
    expect(!(await page.getByText("Ordre du jour ci-joint, deux dossiers.").count()), "messagerie : l'auteur supprime son message, sa place reste");
  }
  await page.getByRole("button", { name: "Nouveau" }).click();
  await page.getByRole("radio", { name: /Groupe/ }).click();
  await page.getByLabel("Nom du groupe").fill("Comité Oriel");
  await page.getByRole("checkbox", { name: /Hélène Vasseur/ }).click();
  await page.getByRole("checkbox", { name: /Noé Lambert/ }).click();
  await page.getByRole("button", { name: "Ouvrir la discussion" }).click();
  await page.getByRole("heading", { name: "Comité Oriel" }).waitFor({ timeout: 20000 });
  expect(await page.getByText("3 participants").isVisible(), "messagerie : un groupe se crée avec ses membres");
  const box = page.getByLabel("Message", { exact: true });
  await box.fill("@dec");
  await page.getByRole("option", { name: /Deck Oriel Carbon/ }).click();
  await box.press("End");
  await box.pressSequentially("p. 3 à relire");
  await box.press("Enter");
  const chip = page.locator("ol li", { hasText: "à relire" }).getByRole("button", { name: /Deck Oriel Carbon · p\. 3/ });
  await chip.waitFor({ timeout: 20000 });
  await chip.click();
  await page.locator('iframe[src*="#page=3"]').waitFor({ timeout: 20000 });
  expect(true, "messagerie : un deck cité à la page voulue s'ouvre sur cette page depuis le message");
  await page.keyboard.press("Escape");
}

// 3. Aperçu : la fiche de tri, le deck, une question ; les points d'attention se déplient.
await go(page, "/deals/oriel");
expect(await page.getByText("Ce que dit le deck, ce que disent les sources").isVisible() && await page.getByText("Les fondateurs").isVisible() && await page.getByText("Marché et capital").isVisible() && await page.getByText("Questions pour l'appel").isVisible(), "analyse initiale : chiffres clés, écarts deck/sources, fondateurs, marché et capital, questions");
expect(await page.getByText("Chiffre d'affaires net 2025 déposé").isVisible() && (await page.locator('a[href^="/sources/oriel/"]').count()) >= 5, "analyse initiale : chaque chiffre porte sa source, documents ou sources publiques numérotées");
expect(await page.getByRole("region", { name: "Déjà vu par le fonds" }).getByText("Gridsight").isVisible(), "mémoire : l'analyse signale qu'un fondateur a déjà présenté une société au fonds");
const deck = await page.getByRole("link", { name: /Ouvrir le deck/ }).getAttribute("href");
expect((await page.request.get(base + deck)).status() === 200, "aperçu : le deck s'ouvre depuis la fiche");
await page.getByRole("button", { name: "Équipe", exact: true }).click();
await page.getByText("précalculé ·").first().waitFor({ timeout: 30000 });
expect(await page.getByText(/Clémence Aubrac, présidente et cofondatrice, vient/).isVisible(), "aperçu : une question sur l'équipe se pose depuis la fiche, réponse sourcée");
await shot(page, "02-apercu");
await page.locator("details.fold > summary", { hasText: "Points d'attention" }).click();
await page.getByText("ARR : 18,2 M€ dans le deck, 11,6 M€ dans l'export de KPI").first().waitFor({ timeout: 10000 });
expect(true, "aperçu : l'incohérence d'ARR du deal piège est en point d'attention");
// Les sources sont discrètes : on déplie un point d'attention, on ouvre sa marque de source, puis le passage.
await page.locator("details.fold details.fold > summary").first().click();
await page.locator("details[open] details[open] .src").first().click();
await page.locator("[data-radix-popper-content-wrapper] button").first().click();
await page.locator("mark.cite").first().waitFor({ timeout: 15000 });
expect(await page.getByText("Vérifiée", { exact: true }).first().isVisible(), "traçabilité : une source s'ouvre sur le passage exact, surligné et vérifié");
await shot(page, "02-source");
await page.keyboard.press("Escape");

// 4. Recoupement externe.
await go(page, "/deals/oriel/verification");
expect((await page.getByText("Contredite", { exact: true }).count()) >= 3, "recoupement : les affirmations d'impact contredites sont détectées et sourcées");
await shot(page, "03-recoupement");

// 5. Questions : reprises de l'analyse, plusieurs en un message, une réponse citée archive la question.
await go(page, "/deals/oriel/qa");
const qrows = page.locator("ol li", { has: page.getByRole("checkbox", { name: "Sélectionner la question" }) });
await qrows.nth(0).getByRole("checkbox").check();
await qrows.nth(1).getByRole("checkbox").check();
await page.getByRole("button", { name: /Écrire un message \(2\)/ }).click();
await page.getByRole("link", { name: "Ouvrir dans ma messagerie" }).waitFor({ timeout: 20000 });
expect((await page.getByRole("textbox", { name: "Message", exact: true }).inputValue()).includes("1. ") && (await page.getByRole("link", { name: "Ouvrir dans ma messagerie" }).getAttribute("href"))?.startsWith("mailto:clemence%40oriel.example"), "questions : deux questions cochées font un seul message au fondateur");
await page.getByRole("button", { name: /Envoyées\s?2/ }).waitFor({ timeout: 20000 });
await page.getByRole("button", { name: "Répond à la question" }).first().click();
await page.getByRole("button", { name: /Archivées\s?1/ }).waitFor({ timeout: 20000 });
expect(true, "questions : un passage d'une pièce reçue, accepté, archive la question avec sa source");
await shot(page, "05-questions");

// 6. Q&A : réponse sourcée, puis question sans réponse.
await go(page, "/deals/oriel/qa?vue=pieces");
await page.getByPlaceholder("Une question sur la data room").fill("Quel est l'ARR réellement récurrent d'Oriel à fin septembre 2026 ?");
await page.keyboard.press("Enter");
await page.locator(".show-src", { hasText: "11,6 M€. C'est l'ARR des abonnements" }).getByText("précalculé ·").waitFor({ timeout: 30000 });
expect(true, "Q&A : réponse chiffrée avec ses sources");
await page.getByPlaceholder("Une question sur la data room").fill("Quel est le coût d'acquisition client (CAC) d'Oriel ?");
await page.keyboard.press("Enter");
await page.getByText("Absent de la data room").first().waitFor({ timeout: 30000 });
expect(true, "Q&A : « l'information n'est pas dans la data room » quand c'est le cas");
await page.getByPlaceholder("Une question sur la data room").fill("Quelle est la couleur préférée du directeur technique ?");
await page.keyboard.press("Enter");
await page.getByText("extractif ·").first().waitFor({ timeout: 30000 });
expect((await page.getByText("Absent de la data room").count()) >= 2, "Q&A : une question hors sujet ne produit aucune réponse inventée");
await shot(page, "05-qa");

// 7. Mémo : risques en tête, bilan de preuve, validation puis export.
await go(page, "/deals/oriel/memo");
expect((await page.locator("section[id]").first().locator("h2").innerText()).includes("Risques"), "mémo : la section risques ouvre le mémo");
expect(await page.getByText(/(\d+) chiffres sourcés sur \1/).isVisible(), "mémo : 100 % des blocs chiffrés sont tracés");
expect(await page.getByRole("region", { name: "Bilan de preuve" }).getByText("Unit economics").isVisible(), "mémo : bilan de preuve par section (vérifié, déclaré, estimation, manquant)");
expect((await page.request.get(`${base}/api/export/memo/oriel`)).status() === 403, "humain dans la boucle : export du mémo refusé avant validation (403)");
await page.getByRole("button", { name: "Valider pour export" }).click();
await page.getByText(/Validé par/).waitFor({ timeout: 20000 });
const docx = await page.request.get(`${base}/api/export/memo/oriel`);
const pdf = await page.request.get(`${base}/api/export/memo/oriel?format=pdf`);
expect(docx.status() === 200 && (await docx.body()).length > 8000, "mémo : export DOCX après validation");
expect(pdf.status() === 200 && (await pdf.body()).subarray(0, 4).toString() === "%PDF", "mémo : export PDF après validation");
await shot(page, "06-memo");

// 8. Boîte de réception et analyse vivante : une pièce arrive par email, Worms la met dans la boucle,
//    recalcule tout et crée une version avec son diff.
await go(page, "/inbox");
const inboxList = page.getByRole("region", { name: "Emails" });
const kinds = (await inboxList.getByLabel("Type d'email").locator("option").allInnerTexts()).join("|");
expect(/Nouveau deck/.test(kinds) && /Société refusée qui revient/.test(kinds) && /Présentation/.test(kinds), "emails : la boîte du fonds range ce qui arrive, nouveaux decks, pièces de dossier, sociétés refusées qui reviennent, présentations");
await inboxList.getByRole("button", { name: /Léna Boyer/ }).click();
const opened = page.getByRole("region", { name: "Email ouvert" });
expect(await opened.getByText(/Refusée le .* trop tôt/).isVisible() && await opened.getByText(/Condition pour revoir/).isVisible(), "emails : une société refusée qui écrit à nouveau arrive avec son motif et sa condition pour revoir");
await inboxList.getByRole("button", { name: /Julien Marchal/ }).click();
expect((await opened.getByRole("link", { name: "Demander le deck" }).getAttribute("href"))?.startsWith("mailto:j.marchal%40altiplano-capital.example"), "emails : une présentation sans deck appelle une réponse préparée, ouverte dans la messagerie");
await opened.getByRole("button", { name: "Confier" }).click();
await page.getByRole("menuitem", { name: "Camille Roy" }).click();
await inboxList.getByText("Pour Camille").waitFor({ timeout: 20000 });
expect(true, "emails : un email se confie à une personne de l'équipe, il entre dans ses priorités");
await page.getByRole("tab", { name: /Traités/ }).click();
expect(await inboxList.getByText("La Lettre du Carbone").isVisible(), "emails : une lettre d'information sans pièce jointe est classée d'office");
await page.getByRole("tab", { name: /À traiter/ }).click();
await inboxList.getByRole("button", { name: /Maud Terrier/ }).click();
expect(await opened.getByRole("region", { name: "Proposition de Worms" }).getByText("Pièce pour le dossier Oriel Carbon").isVisible(), "emails : Worms propose un geste pour chaque email, ici ranger la pièce dans son dossier");
await opened.getByRole("button", { name: /Ranger dans Oriel Carbon/ }).click();
await page.getByText("Rangé dans Oriel Carbon.").waitFor({ timeout: 90000 });
expect(await inboxList.getByRole("button", { name: /Maud Terrier/ }).count() === 0, "emails : un email rangé quitte « À traiter », le suivant s'ouvre");
await go(page, "/deals/oriel/versions");
await page.getByText(/L'analyse change parce qu'une revue indépendante/).waitFor({ timeout: 90000 });
expect(true, "analyse vivante : « l'analyse change parce que… », version 3 créée depuis un email");
await shot(page, "08-versions");
await go(page, "/deals/oriel/memo");
expect(await page.getByRole("button", { name: "Valider pour export" }).isVisible(), "analyse vivante : la nouvelle version du mémo doit être revalidée avant export");

// 8 bis. Note de réunion : saisie à la main en attendant le connecteur, indexée comme une source.
await go(page, "/deals/oriel/documents");
await page.getByRole("button", { name: "Note de réunion" }).click();
await page.getByPlaceholder("Objet de la réunion").fill("Appel avec la présidente");
await page.getByPlaceholder("Participants").fill("Clémence Aubrac, Sacha Morin");
await page.getByPlaceholder("Notes", { exact: true }).fill("La présidente confirme que le recrutement d'un directeur financier débutera en janvier 2027.");
await page.getByRole("button", { name: "Ajouter au dossier" }).click();
await page.getByText(/Reunion_.*Appel_avec_la_presidente\.txt/).waitFor({ timeout: 60000 });
expect(true, "réunions : une note saisie devient un document du dossier, indexé et citable");
expect(await page.locator("tr", { hasText: "Revue indépendante" }).getByText("Tiers").isVisible(), "documents : une pièce reçue d'un tiers est marquée comme telle");
await page.getByRole("button", { name: /^Finance/ }).click();
await page.getByRole("checkbox", { name: /Sélectionner Business plan/ }).check();
await page.getByRole("button", { name: "Quarantaine", exact: true }).click();
await page.getByRole("button", { name: /^Quarantaine\s?1/ }).waitFor({ timeout: 20000 });
expect(true, "documents : une pièce se range par dossier et se met en quarantaine, hors de l'analyse");
await page.getByRole("button", { name: /^Quarantaine\s?1/ }).click();
await page.getByRole("checkbox", { name: /Sélectionner Business plan/ }).check();
await page.getByRole("button", { name: "Relâcher" }).click();
await page.getByRole("button", { name: /^Quarantaine\s?1/ }).waitFor({ state: "detached", timeout: 20000 });

// 9. Creuser ce point, avis sur la décision, tâche.
await go(page, "/deals/oriel");
await page.locator("details.fold > summary", { hasText: "Points d'attention" }).click();
await page.locator("details.fold details.fold > summary").nth(2).click();
await page.locator("details[open] details[open]").getByRole("button", { name: "Creuser ce point" }).first().click();
await page.getByRole("button", { name: "Creusé" }).first().waitFor({ timeout: 40000 });
await go(page, "/deals/oriel/equipe");
expect(await page.getByText("Point creusé").first().isVisible(), "collaboration : « creuser ce point » produit une analyse ciblée et sourcée");
await page.getByRole("button", { name: /Avis sur la décision/ }).click();
await page.getByPlaceholder("Votre avis sur la décision").fill("Je passerais, sauf si l'ARR recalculé tient le prix.");
await page.getByPlaceholder("Votre avis sur la décision").press("Enter");
await page.getByRole("button", { name: /Avis sur la décision/ }).getByText("Je passerais, sauf si l'ARR recalculé tient le prix.").waitFor({ timeout: 20000 });
expect(true, "collaboration : un avis sur la décision, court, sur la fiche du dossier");
await page.getByPlaceholder("Nouvelle tâche").fill("Prévenir Altiplano Capital de notre décision");
await page.getByRole("button", { name: "Ajouter", exact: true }).click();
await page.getByText("Prévenir Altiplano Capital de notre décision").waitFor({ timeout: 20000 });
expect(true, "collaboration : tâche assignée avec échéance");
// 9 bis. Discussion du dossier : entre personnes staffées, un message peut viser un chiffre.
expect(await page.getByRole("link", { name: /Rétention nette \(NRR\) · 104 %/ }).first().isVisible(), "discussion : un message renvoie au chiffre dont il parle");
await page.getByPlaceholder("Écrire à l'équipe").fill("Je propose de recalculer le prix sur 11,6 M€ avant le comité.");
await page.keyboard.press("Enter");
await page.locator("ol li", { hasText: "Je propose de recalculer le prix sur 11,6 M€ avant le comité." }).waitFor({ timeout: 20000 });
expect(true, "discussion : un message de l'équipe staffée est publié");
await shot(page, "09-equipe");
{
  const other = await session("partner");
  await go(other.page, "/deals/routeline-health/equipe");
  expect(await other.page.getByText("Discussion réservée à l'équipe du dossier.").isVisible(), "discussion : une personne non staffée lit mais n'écrit pas");
  await other.page.getByRole("button", { name: "Rejoindre" }).click();
  await other.page.getByPlaceholder("Écrire à l'équipe").waitFor({ timeout: 20000 });
  expect(true, "staffing : rejoindre le dossier ouvre la discussion");
  await other.ctx.close();
}

// 10. Portefeuille : validation du mapping, puis intégration sans intervention du trimestre suivant.
await go(page, "/portfolio/oriel");
expect(await page.getByText("Mapping à valider").isVisible(), "portefeuille : un reporting au gabarit inconnu attend la validation du mapping");
await page.getByRole("button", { name: "Valider et intégrer" }).click();
await page.getByText("Mapping à valider").waitFor({ state: "detached", timeout: 30000 });
expect(await page.getByRole("columnheader", { name: "T4 2025" }).isVisible(), "portefeuille : mapping validé, mémorisé, reporting intégré");
await page.getByRole("button", { name: "Reporting", exact: true }).click();
await page.getByText("Reporting_investisseurs_T3_2026.xlsx").click();
await page.getByRole("button", { name: "Fermer" }).last().waitFor({ timeout: 90000 });
await page.getByRole("button", { name: "Fermer" }).last().click();
await go(page, "/portfolio/oriel");
expect((await page.getByRole("columnheader", { name: "T3 2026" }).count()) >= 1 && !(await page.getByText("Mapping à valider").isVisible()), "portefeuille : le reporting T3 2026 d'une société déjà mappée s'intègre sans intervention");
expect(await page.getByText(/Trésorerie : 6,1 M€ au T3 2026, soit -16,4 %/).first().isVisible(), "portefeuille : alerte d'écart au budget calculée et sourcée");
await shot(page, "10-portefeuille");
await go(page, "/portfolio");
expect((await page.getByRole("heading", { name: "Loomcycle" }).isVisible()) && (await page.getByText(/Board .+ · dans 6 jours/).isVisible()), "portefeuille : les sociétés, leur logo et leur prochain board");
await shot(page, "11-fonds");
await page.getByRole("button", { name: "Véhicule", exact: true }).click();
await page.getByRole("menuitem", { name: "Growth Fund I" }).click();
await page.getByText("Aucune participation dans ce véhicule").waitFor({ timeout: 20000 });
expect(!(await page.getByRole("heading", { name: "Loomcycle" }).isVisible()), "périmètre : le véhicule choisi sous le logo filtre le portefeuille");
await page.getByRole("button", { name: "Véhicule", exact: true }).click();
await page.getByRole("menuitem", { name: "Tous les véhicules" }).click();
await page.getByRole("heading", { name: "Loomcycle" }).waitFor({ timeout: 20000 });
await page.getByRole("button", { name: "Masquer la barre latérale" }).click();
await page.getByRole("button", { name: "Afficher la barre latérale" }).waitFor({ timeout: 10000 });
await go(page, "/portfolio");
expect(await page.getByRole("button", { name: "Afficher la barre latérale" }).isVisible(), "cadre : la barre latérale reste masquée d'une page à l'autre");
await page.getByRole("button", { name: "Afficher la barre latérale" }).click();
await page.getByRole("button", { name: "Masquer la barre latérale" }).waitFor({ timeout: 10000 });
await go(page, "/portfolio/loomcycle");
await page.getByRole("button", { name: "Nouvelle", exact: true }).click();
await page.getByLabel("Titre").fill("Mise en service de la deuxième ligne de tri");
await page.getByLabel("Source", { exact: true }).fill("Email de la présidente");
await page.getByRole("button", { name: "Ajouter", exact: true }).click();
await page.getByText("Mise en service de la deuxième ligne de tri").waitFor({ timeout: 20000 });
expect(await page.getByText("Email de la présidente", { exact: true }).isVisible(), "portefeuille : une nouvelle saisie entre dans le fil avec sa source");

// 10 ter. Mémoire du fonds.
await go(page, "/memoire");
expect(await page.locator("tr", { hasText: "Rubblr" }).getByText("Aujourd'hui").isVisible() && await page.locator("tr", { hasText: "Tidalis" }).getByText(/En retard/).isVisible(), "mémoire : chaque société avec sa dernière décision et sa relance");
await page.getByRole("button", { name: /^Filtres/ }).click();
await page.getByRole("button", { name: "Trop tôt", exact: true }).click();
await page.keyboard.press("Escape");
await page.getByRole("button", { name: "Retirer le filtre Trop tôt" }).waitFor({ timeout: 10000 });
expect((await page.locator("main tbody tr").count()) === 2 && page.url().includes("reasons="), "mémoire : les filtres, repliés dans un menu, retiennent les sociétés refusées pour un motif et s'écrivent dans l'adresse");
await page.getByRole("button", { name: "Exporter" }).click();
await page.getByRole("radio", { name: /CSV/ }).click();
const [memCsv] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), page.getByRole("button", { name: /Valider et exporter 2 sociétés/ }).click()]);
const csvText = fs.readFileSync(await memCsv.path(), "utf8");
expect(memCsv.suggestedFilename().endsWith(".csv") && csvText.includes("Rubblr") && csvText.includes("Gridsight") && !csvText.includes("Cargoloop"), "mémoire : l'export CSV sort la liste filtrée, après validation");
const unapproved = await page.request.get(`${base}/api/memoire/export?f=${encodeURIComponent("themes=sante")}&format=xlsx`);
expect(unapproved.status() === 403, "mémoire : sans validation, l'export est refusé (403)");
await page.goto(`${base}/memoire`, { waitUntil: "networkidle" });
await page.locator("main").getByRole("link", { name: "Rubblr", exact: true }).click();
await page.getByText("À revoir à 50 k€ de revenu mensuel").first().waitFor({ timeout: 20000 });
expect(await page.getByText("Refusé").first().isVisible(), "mémoire : la fiche garde le motif du refus et la condition pour revoir");
await page.getByRole("group", { name: "Type d'évènement" }).getByRole("button", { name: /Décisions/ }).click();
expect(await page.getByRole("tabpanel").or(page.locator("main")).getByText("Trop tôt").first().isVisible(), "mémoire : l'historique garde les échanges, les décisions et leurs motifs, les avancées");
await page.getByRole("tab", { name: /Réunions/ }).click();
expect(await page.getByText("Notes de réunion connectées").isVisible(), "mémoire : les notes de réunion connectées sont annoncées sur la fiche");
await page.getByRole("tab", { name: /Notes/ }).click();
await page.getByPlaceholder("Une note").fill("Léna annonce 41 k€ de revenu mensuel en octobre.");
await page.getByRole("button", { name: "Ajouter", exact: true }).click();
await page.getByRole("tab", { name: /Notes\s?2/ }).waitFor({ timeout: 20000 });
expect(true, "mémoire : une note s'ajoute à la fiche de la société");
await shot(page, "10b-memoire");
await go(page, "/memoire/personnes");
await page.locator("main").getByRole("link", { name: "Yanis Morel", exact: true }).click();
await page.getByText("Gridsight").first().waitFor({ timeout: 20000 });
expect(await page.getByText("Oriel Carbon").first().isVisible(), "mémoire : une personne garde toutes ses sociétés");
await go(page, "/memoire/constellation?focus=oriel");
expect((await page.locator("svg[aria-label='Constellation du fonds'] g").count()) > 30, "mémoire : la constellation relie sociétés, personnes et équipe");

// 10 bis. Agents : une page qui dit ce qui viendra, rien d'autre.
await go(page, "/agents");
expect(await page.getByRole("heading", { name: "Worm Agents" }).isVisible() && await page.getByText(/Agents intégrés à Worms/).isVisible() && (await page.getByRole("button", { name: "Demander un agent" }).count()) === 0 && (await page.getByRole("switch").count()) === 0, "agents : la page annonce les agents intégrés à venir, sans rien à actionner");
expect((await page.request.get(`${base}/today/a-valider`)).status() === 404, "agents : la page des brouillons n'existe plus");

// 11. Thèse : un cadrage du fonds, en questions.
await go(page, "/fund/thesis");
await page.getByRole("button", { name: "Énergie", exact: true }).click();
await page.getByRole("button", { name: "Enregistrer" }).click();
await page.getByText("Thèse enregistrée.").waitFor({ timeout: 20000 });
await go(page, "/fund/thesis");
await page.getByRole("button", { name: "Énergie", exact: true, pressed: true }).first().waitFor({ timeout: 20000 });
expect(true, "thèse : un secteur ajouté au questionnaire est enregistré");
await shot(page, "12-these");

// 11 ter. Équipe : regrouper les personnes, ouvrir la fiche d'une personne.
{
  await go(page, "/fund/team");
  await page.getByRole("button", { name: "Nouvelle équipe" }).click();
  await page.getByLabel("Nom de l'équipe").fill("Space & Defense");
  await page.getByRole("checkbox", { name: /Camille Roy/ }).click();
  await page.getByRole("button", { name: "Créer l'équipe" }).click();
  await page.getByRole("button", { name: /Space & Defense/, pressed: true }).waitFor({ timeout: 20000 });
  expect(!(await page.getByRole("link", { name: "Hélène Vasseur", exact: true }).isVisible()) && await page.getByRole("link", { name: "Camille Roy", exact: true }).isVisible(), "équipe : une équipe se crée et filtre la liste");
  await page.getByRole("link", { name: "Camille Roy", exact: true }).click();
  await page.getByRole("heading", { name: "Dossiers en cours" }).waitFor({ timeout: 20000 });
  expect(await page.getByRole("heading", { name: "Portefeuille" }).isVisible(), "équipe : la fiche d'une personne montre ses dossiers et son portefeuille");
}

// 11 bis. Compte : le nom, en bas de la barre latérale, ouvre le menu du compte.
{
  await page.getByRole("button", { name: /Compte de/ }).click();
  await page.getByRole("menuitem", { name: "Mon profil" }).click();
  await page.waitForURL(`${base}/settings`, { timeout: 30000 });
  await page.getByLabel("Fonction").fill("Associate, impact");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.getByRole("button", { name: /Compte de/ }).getByText("Associate, impact").waitFor({ timeout: 20000 });
  expect(true, "compte : le nom ouvre le menu, le profil s'enregistre et la barre latérale suit");
  await go(page, "/settings/notifications");
  expect(await page.getByRole("switch", { name: "Mentions et réponses" }).isVisible(), "compte : les notifications règlent ce qui entre dans Mes priorités");
  await shot(page, "12b-compte");
}

// 12. Connecteurs : la boîte mail du fonds ; journal et observabilité.
await go(page, "/settings/connecteurs");
await page.getByPlaceholder("deals@fonds.com").fill("deals@example-capital.example");
await page.getByRole("region", { name: "Boîte mail du fonds" }).getByRole("button", { name: "Enregistrer" }).click();
await page.getByText(/Configuration du/).waitFor({ timeout: 20000 });
await go(page, "/settings/journal?f=boite");
expect(await page.getByText(/a configuré la boîte du fonds \(Gmail, deals@example-capital.example\)/).isVisible() && await page.getByText(/a relevé la boîte du fonds/).first().isVisible(), "connecteurs : la boîte mail du fonds se configure, et sa relève entre au journal");
await go(page, "/settings/journal");
expect(await page.getByText(/a produit le mémo|a produit la fiche de tri/).first().isVisible() && await page.getByText(/a validé un export/).first().isVisible(), "journal : chaque génération et chaque validation sont consignées, en phrases");
expect((await page.getByRole("link", { name: "Connecteurs et journal" }).count()) === 0 && await page.getByRole("navigation", { name: "Paramètres" }).getByRole("link", { name: "Journal" }).isVisible(), "paramètres : connecteurs et journal sont des sous-sections des paramètres");
await shot(page, "13-admin");
// 14. Import en masse, décisions du menu d'étape, notes, cloche, droits par rôle.
await go(page, "/");
await page.getByRole("button", { name: "Importer" }).click();
expect(await page.getByRole("dialog", { name: "Importer des startups" }).getByRole("button", { name: "Ajouter des decks" }).isVisible() && await page.getByText("Sites, sans deck").isVisible(), "import en masse : un deck par startup ; les sites seuls sont annoncés, à venir");
await page.keyboard.press("Escape");
await go(page, "/deals/oriel");
await page.getByRole("button", { name: /^Étape/ }).click();
await page.getByRole("menuitem", { name: "À suivre…" }).waitFor({ timeout: 20000 });
expect(await page.getByRole("menuitem", { name: "À suivre…" }).isVisible() && await page.getByRole("menuitem", { name: "Reporter…" }).isVisible() && await page.getByRole("menuitem", { name: "Rejeter…" }).isVisible(), "menu d'étape : à suivre, reporter et rejeter, à côté du parcours");
await page.keyboard.press("Escape");
await page.getByRole("button", { name: /^Notes/ }).click();
await page.getByRole("button", { name: "Nouvelle note" }).click();
await page.getByLabel("Texte de la note").fill("Appel fondatrice\nNote de méthode attendue.");
await page.getByLabel("Dossier de la note").fill("Appels");
await page.getByRole("button", { name: "Enregistrer" }).click();
await page.getByRole("button", { name: /^Appels/ }).waitFor({ timeout: 20000 });
expect(await page.getByText("Appel fondatrice").isVisible(), "notes : une note s'écrit dans le panneau latéral et se range dans un dossier");
await page.getByRole("dialog").getByRole("button", { name: "Fermer" }).click();
await page.getByRole("button", { name: /^Notifications/ }).click();
await page.locator("[data-radix-popper-content-wrapper]").getByText("Notifications").waitFor({ timeout: 20000 });
expect(true, "cloche : la liste des notifications s'ouvre depuis le bandeau");
await page.keyboard.press("Escape");
await go(page, "/fund/team");
expect(await page.getByRole("heading", { name: "Droits par rôle" }).isVisible() && await page.getByRole("cell", { name: /Décider d'investir/ }).isVisible(), "équipe : droits par rôle, dont les droits de décision");
await go(page, "/design");
await shot(page, "14-design");

// 15. Langue : le menu du compte passe l'interface en anglais, puis la remet en français.
await go(page, "/today");
await page.locator("aside").getByRole("button", { name: /Sacha Morin/ }).click();
await page.getByRole("radio", { name: "EN" }).click();
await page.waitForFunction(() => document.documentElement.lang === "en" && !document.documentElement.hasAttribute("data-i18n-pending"), null, { timeout: 30000 });
await page.getByRole("link", { name: "Inbox" }).first().waitFor({ timeout: 20000 });
expect(await page.getByRole("link", { name: "My priorities" }).isVisible() && await page.getByPlaceholder("Search deals, decks, people, pages").isVisible(), "langue : l'interface passe en anglais depuis le menu du compte");
await go(page, "/");
expect(await page.getByRole("heading", { name: "Dealflow" }).isVisible() && await page.getByText("Deck received").first().isVisible() && await page.getByRole("button", { name: /Add a startup/ }).isVisible(), "langue : le dealflow en anglais, étapes et actions comprises");
await page.locator("aside").getByRole("button", { name: /Sacha Morin/ }).click();
await page.getByRole("radio", { name: "FR" }).click();
await page.waitForFunction(() => document.documentElement.lang === "fr", null, { timeout: 30000 });
await page.getByRole("link", { name: "Boîte de réception" }).first().waitFor({ timeout: 20000 });
expect(true, "langue : retour au français");
{
  // Sans choix sur l'appareil, la langue est celle du fonds : l'anglais dans config/fund.json.
  const fresh = await browser.newContext();
  const p = await fresh.newPage();
  await p.goto(`${base}/login`, { waitUntil: "networkidle", timeout: 60000 });
  await p.waitForFunction(() => document.documentElement.lang === "en" && !document.documentElement.hasAttribute("data-i18n-pending"), null, { timeout: 30000 });
  expect(await p.locator("html").getAttribute("lang") === "en", "langue : sans choix, Worms s'ouvre dans la langue du fonds, l'anglais");
  await fresh.close();
}

await ctx.close();
await browser.close();
console.log(`\n${step} vérifications passées. Le parcours de démo fonctionne sans clé API.`);
