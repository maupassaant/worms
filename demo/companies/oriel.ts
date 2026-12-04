/**
 * Oriel Carbon — LE DEAL PIÈGE de la démonstration.
 * Société fictive. Toute ressemblance avec une société existante est fortuite.
 *
 * Le deck est séduisant. La data room raconte autre chose :
 *  - l'« ARR » de 18,2 M€ additionne 11,6 M€ d'abonnements et 6,6 M€ de volume de crédits revendus ;
 *  - la rétention, la marge, le runway et le nombre de clients sont présentés sur des périmètres flatteurs ;
 *  - les « 2,4 Mt de CO2e évitées » sont le cumul des crédits vendus, sans additionnalité ni audit.
 * Un troisième document, déposé en direct pendant la démo, achève le dossier.
 */
import type { CompanySpec, DemoBrief } from "../types";

const DECK = "deck";
const KPI = "dr-kpi";
const COMPTES = "dr-comptes";
const CLIENTS = "dr-clients";
const NOTE = "dr-impact";
const PV = "dr-pv";
const BP = "dr-bp";
const CAP = "dr-captable";
const CONTRAT = "dr-contrat";
const PRODUIT = "dr-produit";
const REVUE = "dr-revue";

/* -------------------------------------------------------------------------- */
/* Synthèse de l'analyse initiale, par variante                                */
/* -------------------------------------------------------------------------- */
const BRIEF_V1: DemoBrief = {
  sectors: ["Climat et environnement", "Logiciel B2B"],
  stage: "Série B",
  as_of: { period: "2026-09", what: "Chiffres du deck arrêtés à fin septembre 2026" },
  key_figures: [
    { label: "Revenu", value: "9,7 M€", detail: "Revenus 2025 selon le deck, non recoupés", cites: [{ doc: DECK, quote: "Revenus 2025 : 9,7 M€." }] },
    { label: "Tour en cours", value: "30 M€", detail: "Série B, pré-money de 120 M€", cites: [{ doc: DECK, quote: "Montant recherché : 30 M€, sur une valorisation pré-money de 120 M€." }] },
    { label: "Chiffre clé", value: "18,2 M€", detail: "ARR à fin septembre 2026, définition non précisée", cites: [{ doc: DECK, quote: "ARR à fin septembre 2026" }] },
    { label: "Fondateurs", value: "2", detail: "Clémence Aubrac, Yanis Morel", cites: [{ doc: DECK, quote: "Clémence Aubrac, présidente et cofondatrice" }] },
  ],
  founders: [
    { name: "Clémence Aubrac", role: "Présidente et cofondatrice", background: "Dix ans de conseil en stratégie climat, cofonde Oriel en 2019.", cites: [{ doc: DECK, quote: "dix ans de conseil en stratégie climat" }], ext: [{ source: "dirigeant-aubrac", excerpt: "Elle a cofondé Oriel Carbon en 2019." }] },
    { name: "Yanis Morel", role: "Directeur technique et cofondateur", background: "Dirige l'équipe data d'un énergéticien européen de 2014 à 2019.", cites: [{ doc: DECK, quote: "ancien directeur data d'un énergéticien européen" }], ext: [{ source: "dirigeant-morel", excerpt: "Yanis Morel a dirigé l'équipe data d'un énergéticien européen de 2014 à 2019." }] },
  ],
  model: {
    summary: "Oriel vend aux ETI soumises à la CSRD un abonnement annuel à une plateforme de mesure et de réduction, et prend une commission sur les crédits carbone achetés par ces mêmes clients.",
    segments: [
      { buyer: "ETI et groupes soumis à la CSRD", offer: "Abonnement annuel à la plateforme, facturé d'avance.", note: "Contrat annuel moyen de 54 k€ selon le deck, non recoupé.", cites: [{ doc: DECK, quote: "Abonnement annuel à la plateforme, facturé d'avance." }] },
      { buyer: "Les mêmes clients, acheteurs de crédits", offer: "Commission sur les crédits carbone achetés via la place de marché.", note: "Taux de commission absent du deck.", cites: [{ doc: DECK, quote: "Commission sur les crédits carbone achetés via la place de marché." }] },
    ],
  },
  traction: {
    summary: "Le deck annonce 18,2 M€ d'ARR et 340 clients, sans distinguer abonnements et crédits.",
    figures: [
      { label: "ARR affiché", value: "18,2 M€", detail: "Fin septembre 2026, déclaré", cites: [{ doc: DECK, quote: "ARR à fin septembre 2026" }] },
      { label: "Clients", value: "340", detail: "Dont 12 groupes du SBF 120, déclaré", cites: [{ doc: DECK, quote: "340 clients, dont 12 groupes du SBF 120." }] },
    ],
  },
  equity: {
    figures: [{ label: "Tour recherché", value: "30 M€", detail: "Série B, clôture visée au premier trimestre 2027", cites: [{ doc: DECK, quote: "Clôture visée : premier trimestre 2027." }] }],
    rounds: [
      { date: "2022", round: "Série A", amount: "12 M€", investors: "Altiplano Capital, chef de file", cites: [{ doc: DECK, quote: "Série A de 12 M€ en 2022 menée par Altiplano Capital." }] },
      { date: "2020", round: "Amorçage", amount: "2,5 M€", investors: "Non précisé", cites: [{ doc: DECK, quote: "amorçage de 2,5 M€ en 2020" }] },
    ],
  },
  competitors: {
    items: [
      { name: "Carbometrik", website: "carbometrik.example", offer: "Bilan carbone automatisé des ETI à partir des données comptables, reporting CSRD.", ext: [{ source: "concurrent-carbometrik", excerpt: "Carbometrik automatise le bilan carbone des entreprises de taille intermédiaire à partir de leurs données comptables." }] },
      { name: "Sobrio", website: "sobrio.example", offer: "Plans de réduction des émissions des ETI industrielles, site par site.", ext: [{ source: "concurrent-sobrio", excerpt: "Sobrio accompagne les ETI industrielles dans leurs plans de réduction des émissions, site par site." }] },
    ],
    note: "Le deck présente des catégories de concurrents, pas des sociétés nommées.",
  },
  market: {
    segment: "Logiciels de comptabilité carbone vendus aux ETI européennes",
    size: "1,1 Md€ en 2026",
    growth: "+24 % par an jusqu'en 2030",
    scope: "Entreprises de 250 à 5 000 salariés, hors conseil et hors crédits carbone. Les 9 Md€ du deck ajoutent la contribution volontaire.",
    method: "Étude sectorielle fondée sur un sondage de 600 entreprises et les revenus publiés de 14 éditeurs : une estimation, pas des ventes observées.",
    cites: [{ doc: DECK, quote: "Source : estimations Oriel à partir d'études sectorielles." }],
    ext: [
      { source: "etude-marche", excerpt: "Le marché européen des logiciels de comptabilité carbone vendus aux entreprises de 250 à 5 000 salariés est estimé à 1,1 Md€ en 2026." },
      { source: "etude-marche", excerpt: "La croissance annuelle attendue est de 24 % jusqu'en 2030." },
    ],
  },
  capital: {
    trend: "inconnue",
    summary: "Plusieurs éditeurs du segment ont levé en 2026. Les sources ne permettent pas de mesurer l'évolution du capital investi dans la comptabilité carbone.",
    window: { title: "Fenêtre de financement ouverte, concurrents financés", text: "Le capital reste accessible aux éditeurs qui montrent une base de clients large ; deux concurrents directs d'Oriel ont levé cette année." },
    rounds: [
      { company: "Vertigo Carbon", amount: "40 M€", round: "Série C", place: "Allemagne", date: "mars 2026", investors: "Nordlicht Ventures", ext: [{ source: "levee-vertigo", excerpt: "annonce une série C de 40 M€ menée par Nordlicht Ventures" }] },
      { company: "Sobrio", amount: "18 M€", round: "Série B", place: "France", date: "mai 2026", investors: "Non communiqués", ext: [{ source: "concurrent-sobrio", excerpt: "Sobrio a annoncé une levée de 18 M€ en série B en mai 2026." }] },
      { company: "Scopia", amount: "6 M€", round: "Seed", place: "Pays-Bas", date: "juillet 2026", investors: "Canal Partners", ext: [{ source: "levee-scopia", excerpt: "a levé 6 M€ en seed auprès de Canal Partners" }] },
    ],
  },
};

const BRIEF_V2: DemoBrief = {
  ...BRIEF_V1,
  as_of: { period: "2026-09", what: "Export KPI arrêté au T3 2026" },
  key_figures: [
    { label: "Revenu", value: "8,2 M€", detail: "Chiffre d'affaires net 2025 déposé ; 9,7 M€ dans le deck", ext: [{ source: "greffe-2025", excerpt: "Chiffre d'affaires net : 8 248 milliers d'euros." }], cites: [{ doc: DECK, quote: "Revenus 2025 : 9,7 M€." }] },
    BRIEF_V1.key_figures[1],
    { label: "Chiffre clé", value: "11,6 M€", detail: "ARR des abonnements au T3 2026 ; 18,2 M€ affichés", cites: [{ doc: KPI, quote: "ARR abonnements SaaS (fin de période) | 8 300 000 | 9 100 000 | 9 900 000 | 10 800 000 | 11 600 000" }] },
    BRIEF_V1.key_figures[3],
  ],
  traction: {
    summary: "Les abonnements passent de 8,3 M€ à 11,6 M€ d'ARR en un an ; 212 clients paient sur 340 comptes et le premier pèse 19 % de l'ARR.",
    figures: [
      { label: "ARR des abonnements", value: "11,6 M€", detail: "T3 2026, export KPI", cites: [{ doc: KPI, quote: "ARR abonnements SaaS (fin de période) | 8 300 000 | 9 100 000 | 9 900 000 | 10 800 000 | 11 600 000" }] },
      { label: "Clients payants", value: "212", detail: "Sur 340 comptes", cites: [{ doc: CLIENTS, quote: "Clients payants (abonnement actif) | 212" }] },
      { label: "Rétention nette", value: "104 %", detail: "Abonnements, 12 mois glissants ; 128 % affichés", cites: [{ doc: KPI, quote: "Rétention nette abonnements SaaS, 12 mois glissants (%) | 107 | 106 | 105 | 104 | 104" }] },
    ],
  },
};

const BRIEF_V3: DemoBrief = {
  ...BRIEF_V2,
  as_of: { period: "2026-10", what: "Revue indépendante des crédits d'octobre 2026" },
};


const spec: CompanySpec = {
  slug: "oriel",
  name: "Oriel Carbon",
  legalName: "Oriel Carbon SAS",
  tagline: "Logiciel de comptabilité carbone et place de marché de crédits pour les ETI européennes",
  theme: "environnement",
  country: "France",
  city: "Lyon",
  foundedYear: 2019,
  website: "https://oriel-carbon.example",
  stage: "dd",
  round: { name: "Série B", amountMEUR: 30, preMoneyMEUR: 120 },
  brandColor: "#3b6ea5",
  owner: "associate",

  documents: [
    {
      key: DECK,
      filename: "Oriel_Deck_Serie_B_2026-10.pdf",
      title: "Oriel Carbon — Série B",
      category: "deck",
      format: "slides-pdf",
      date: "Octobre 2026",
      slides: [
        { title: "Oriel Carbon", kicker: "La plateforme climat des ETI européennes", bullets: ["Série B — 30 M€", "Octobre 2026 — Document confidentiel"] },
        {
          title: "Les ETI doivent agir sur le climat, sans équipe dédiée",
          kicker: "Problème",
          bullets: [
            "La directive CSRD impose un reporting carbone à près de 50 000 entreprises en Europe.",
            "Une ETI de 800 salariés n'a ni expert carbone ni outil : le bilan est fait une fois, sur tableur, puis oublié.",
            "Les directions générales veulent un résultat visible : mesurer, réduire, contribuer.",
          ],
        },
        {
          title: "Une plateforme unique : mesurer, réduire, contribuer",
          kicker: "Solution",
          bullets: [
            "Mesure : bilan carbone automatisé à partir des données comptables et d'achats.",
            "Réduction : plan d'action chiffré, suivi par site et par fournisseur.",
            "Contribution : place de marché de crédits carbone certifiés, intégrée à la plateforme.",
          ],
        },
        {
          title: "Une traction parmi les meilleures de la catégorie",
          kicker: "Traction",
          stats: [
            { value: "18,2 M€", label: "ARR à fin septembre 2026" },
            { value: "+92 %", label: "Croissance de l'ARR sur 12 mois" },
            { value: "128 %", label: "Rétention nette (NRR)" },
          ],
          bullets: ["340 clients, dont 12 groupes du SBF 120.", "Revenus 2025 : 9,7 M€."],
        },
        {
          title: "Une croissance régulière, trimestre après trimestre",
          kicker: "Traction",
          chart: {
            title: "ARR en fin de trimestre",
            unit: "M€",
            asImage: true,
            points: [
              { label: "T3 2025", value: 9.5 },
              { label: "T4 2025", value: 12.7 },
              { label: "T1 2026", value: 14.7 },
              { label: "T2 2026", value: 16.6 },
              { label: "T3 2026", value: 18.2 },
            ],
          },
        },
        {
          title: "Un modèle logiciel à forte marge",
          kicker: "Business model",
          stats: [
            { value: "78 %", label: "Marge brute" },
            { value: "54 k€", label: "Contrat annuel moyen" },
            { value: "14 mois", label: "Retour sur coût d'acquisition" },
          ],
          bullets: ["Abonnement annuel à la plateforme, facturé d'avance.", "Commission sur les crédits carbone achetés via la place de marché."],
        },
        {
          title: "Des clients de référence dans l'industrie et les services",
          kicker: "Clients",
          bullets: [
            "Groupe Marelec, Transports Vauban, Laiteries du Haut-Forez, Assurances Méridia, Cimenterie de l'Arc.",
            "Aucun client ne représente une part significative du revenu.",
            "Taux de renouvellement des contrats : 96 %.",
          ],
        },
        {
          title: "2,4 millions de tonnes de CO2e évitées",
          kicker: "Impact",
          stats: [
            { value: "2,4 Mt", label: "CO2e évitées depuis 2020" },
            { value: "100 %", label: "Crédits certifiés" },
            { value: "340", label: "Entreprises engagées" },
          ],
          bullets: ["Oriel est une entreprise à impact par construction : chaque client réduit ses émissions.", "Notre impact équivaut aux émissions annuelles de 260 000 Français."],
        },
        {
          title: "Un marché de 9 Md€ en Europe d'ici 2030",
          kicker: "Marché",
          bullets: [
            "Logiciels de comptabilité carbone : 3,8 Md€ en 2030, croissance annuelle de 27 %.",
            "Marché volontaire de la contribution carbone en Europe : 5,2 Md€ en 2030.",
            "Source : estimations Oriel à partir d'études sectorielles.",
          ],
        },
        {
          title: "Une avance produit face à des concurrents fragmentés",
          kicker: "Concurrence",
          table: {
            headers: ["Acteur", "Mesure", "Réduction", "Contribution"],
            rows: [
              ["Oriel Carbon", "Oui", "Oui", "Oui"],
              ["Éditeurs de comptabilité carbone", "Oui", "Partiel", "Non"],
              ["Courtiers en crédits carbone", "Non", "Non", "Oui"],
              ["Cabinets de conseil", "Oui", "Oui", "Non"],
            ],
          },
        },
        {
          title: "Une équipe complète, 96 collaborateurs",
          kicker: "Équipe",
          bullets: [
            "Clémence Aubrac, présidente et cofondatrice — dix ans de conseil en stratégie climat.",
            "Yanis Morel, directeur technique et cofondateur — ancien directeur data d'un énergéticien européen.",
            "Hugo Lestrade, directeur des opérations — ancien directeur commercial d'un éditeur SaaS.",
            "Une direction financière structurée pour accompagner l'hypercroissance.",
          ],
        },
        {
          title: "Une trajectoire financée et maîtrisée",
          kicker: "Finances",
          stats: [
            { value: "20 mois", label: "Runway avant la levée" },
            { value: "45 M€", label: "ARR visé fin 2028" },
            { value: "2028", label: "Année de rentabilité" },
          ],
          bullets: ["Levées précédentes : amorçage de 2,5 M€ en 2020, Série A de 12 M€ en 2022 menée par Altiplano Capital."],
        },
        {
          title: "Série B : 30 M€ pour devenir le leader européen",
          kicker: "Le tour",
          bullets: [
            "Montant recherché : 30 M€, sur une valorisation pré-money de 120 M€.",
            "Emploi des fonds : 45 % expansion Allemagne et Benelux, 35 % produit, 20 % place de marché.",
            "Clôture visée : premier trimestre 2027.",
          ],
        },
      ],
    },
    {
      key: KPI,
      filename: "02_KPI_trimestriels_2024-2026.xlsx",
      title: "KPI trimestriels 2024-2026",
      category: "finance",
      format: "xlsx",
      sheets: [
        {
          name: "Revenus récurrents",
          rows: [
            ["Indicateur (en euros)", "T3 2025", "T4 2025", "T1 2026", "T2 2026", "T3 2026"],
            ["ARR abonnements SaaS (fin de période)", 8300000, 9100000, 9900000, 10800000, 11600000],
            ["Volume de crédits revendus sur le trimestre (brut)", 300000, 900000, 1200000, 1450000, 1650000],
            ["Volume de crédits annualisé (trimestre x 4)", 1200000, 3600000, 4800000, 5800000, 6600000],
            ["Indicateur « ARR » du deck (SaaS + volume annualisé)", 9500000, 12700000, 14700000, 16600000, 18200000],
            ["Taux de commission moyen sur crédits (%)", 12, 12, 12, 12, 12],
            ["Commission nette sur crédits du trimestre", 36000, 108000, 144000, 174000, 198000],
            ["Marge brute SaaS (%)", 79, 79, 79, 79, 79],
          ],
        },
        {
          name: "Rétention",
          rows: [
            ["Indicateur", "T3 2025", "T4 2025", "T1 2026", "T2 2026", "T3 2026"],
            ["Rétention nette abonnements SaaS, 12 mois glissants (%)", 107, 106, 105, 104, 104],
            ["Rétention brute abonnements SaaS, 12 mois glissants (%)", 91, 90, 90, 89, 89],
            ["Rétention nette y compris volume de crédits (%)", 119, 131, 133, 130, 128],
            ["Clients payants perdus sur 12 mois glissants", 14, 17, 19, 22, 24],
          ],
        },
        {
          name: "Trésorerie",
          rows: [
            ["Indicateur (en euros)", "T3 2025", "T4 2025", "T1 2026", "T2 2026", "T3 2026"],
            ["Trésorerie disponible en fin de période", 12900000, 11300000, 9600000, 7900000, 6100000],
            ["Burn mensuel moyen du trimestre", 480000, 530000, 570000, 580000, 610000],
            ["Effectif en fin de période (ETP)", 81, 86, 90, 94, 96],
          ],
        },
      ],
    },
    {
      key: COMPTES,
      filename: "03_Comptes_annuels_2025.pdf",
      title: "Comptes annuels — exercice clos le 31 décembre 2025",
      category: "finance",
      format: "report-pdf",
      issuer: "Oriel Carbon SAS",
      date: "Arrêtés par la présidente le 27 mars 2026",
      sections: [
        {
          heading: "1. Compte de résultat synthétique",
          table: {
            headers: ["En milliers d'euros", "2025", "2024"],
            rows: [
              ["Abonnements SaaS", "8 050", "5 610"],
              ["Commissions sur crédits carbone", "198", "41"],
              ["Chiffre d'affaires net", "8 248", "5 651"],
              ["Coût des ventes", "-1 812", "-1 290"],
              ["Marge brute", "6 436", "4 361"],
              ["Charges d'exploitation", "-12 330", "-9 020"],
              ["Résultat d'exploitation", "-5 894", "-4 659"],
            ],
          },
        },
        {
          heading: "2. Principes de reconnaissance du revenu",
          paragraphs: [
            "Les abonnements à la plateforme sont reconnus de manière linéaire sur la durée du contrat.",
            "Pour la place de marché, la société agit en qualité d'agent : elle ne porte pas le risque de stock et ne fixe pas le prix des crédits. Seule la commission est comptabilisée en chiffre d'affaires.",
            "Le volume brut des crédits revendus s'élève à 1 650 milliers d'euros en 2025. Ce montant ne constitue pas un chiffre d'affaires de la société.",
          ],
        },
        {
          heading: "3. Trésorerie et financement",
          paragraphs: [
            "La trésorerie disponible s'élève à 11 300 milliers d'euros au 31 décembre 2025.",
            "Une ligne de dette de 6 000 milliers d'euros a été négociée avec un établissement spécialisé. Son tirage est conditionné à la réalisation d'une augmentation de capital d'au moins 20 millions d'euros. Elle n'est pas tirée à la date d'arrêté.",
          ],
        },
        {
          heading: "4. Engagements et litiges",
          paragraphs: [
            "La société n'a constitué aucune provision au titre du remplacement éventuel de crédits carbone dont la certification serait remise en cause.",
            "Aucun litige significatif n'est en cours à la date d'arrêté des comptes.",
          ],
        },
      ],
    },
    {
      key: CLIENTS,
      filename: "04_Liste_clients_2026-09.xlsx",
      title: "Liste des clients au 30 septembre 2026",
      category: "commercial",
      format: "xlsx",
      sheets: [
        {
          name: "Synthèse",
          rows: [
            ["Indicateur", "Valeur"],
            ["Comptes clients au total", 340],
            ["Clients payants (abonnement actif)", 212],
            ["Comptes gratuits (essai ou offre découverte)", 128],
            ["ARR abonnements SaaS total (euros)", 11600000],
            ["Part du premier client dans l'ARR SaaS (%)", 19],
            ["Part des cinq premiers clients dans l'ARR SaaS (%)", 41],
            ["Clients appartenant à un groupe du SBF 120", 3],
            ["Filiales de groupes du SBF 120 en compte gratuit", 9],
          ],
        },
        {
          name: "Top 10",
          rows: [
            ["Client", "ARR SaaS (euros)", "Statut", "Échéance du contrat"],
            ["Groupe Marelec", 2204000, "Payant", "2027-03-31"],
            ["Transports Vauban", 870000, "Payant", "2026-12-31"],
            ["Assurances Méridia", 640000, "Payant", "2027-06-30"],
            ["Laiteries du Haut-Forez", 560000, "Payant", "2026-12-31"],
            ["Cimenterie de l'Arc", 482000, "Payant", "2027-01-31"],
            ["Verreries de Givors", 310000, "Payant", "2027-05-31"],
            ["Coopérative Val d'Azergues", 276000, "Payant", "2026-11-30"],
            ["Logis Rhône Habitat", 240000, "Payant", "2027-02-28"],
            ["Papeteries du Dauphiné", 215000, "Payant", "2027-04-30"],
            ["Mutuelle des Monts", 198000, "Payant", "2026-12-31"],
          ],
        },
      ],
    },
    {
      key: NOTE,
      filename: "05_Note_methodologique_impact.docx",
      title: "Note méthodologique — indicateurs d'impact",
      category: "impact",
      format: "docx",
      issuer: "Oriel Carbon — direction de l'impact",
      date: "Version du 4 septembre 2026",
      sections: [
        {
          heading: "1. Indicateur « tonnes de CO2e évitées »",
          paragraphs: [
            "L'indicateur « tonnes évitées » communiqué par Oriel correspond au cumul des crédits carbone vendus via la place de marché depuis 2020, soit 2 410 000 crédits au 31 août 2026.",
            "Un crédit est compté pour une tonne de CO2e, quelle que soit la nature du projet sous-jacent.",
            "Oriel ne réalise pas d'analyse d'additionnalité propre et s'appuie sur la certification délivrée par les standards.",
          ],
        },
        {
          heading: "2. Composition des crédits vendus",
          table: {
            headers: ["Type de projet", "Part des crédits vendus depuis 2020"],
            rows: [
              ["Déforestation évitée (standard Canopée)", "61 %"],
              ["Énergies renouvelables", "22 %"],
              ["Foyers de cuisson améliorés", "11 %"],
              ["Captation et stockage en Europe", "6 %"],
            ],
          },
        },
        {
          heading: "3. Réductions réalisées par les clients",
          paragraphs: [
            "La plateforme calcule le bilan carbone de chaque client payant.",
            "À ce jour, il n'existe aucune mesure consolidée des réductions d'émissions réalisées par les clients après la mise en place de la plateforme.",
            "Sur les 212 clients payants, 47 ont saisi un plan de réduction dans l'outil.",
          ],
        },
        {
          heading: "4. Vérification et périmètre propre",
          paragraphs: [
            "Les indicateurs d'impact n'ont pas fait l'objet d'une vérification par un tiers indépendant.",
            "Oriel n'a pas réalisé de bilan GES sur son propre périmètre. Un premier exercice est prévu en 2027.",
          ],
        },
      ],
    },
    {
      key: PV,
      filename: "06_PV_conseil_2026-06-18.pdf",
      title: "Procès-verbal du conseil d'administration du 18 juin 2026",
      category: "juridique",
      format: "report-pdf",
      issuer: "Oriel Carbon SAS",
      date: "Lyon, le 18 juin 2026",
      sections: [
        {
          heading: "1. Point d'activité",
          paragraphs: [
            "La présidente présente l'activité du deuxième trimestre. L'ARR des abonnements atteint 10,8 M€, en retrait de 6 % par rapport au budget.",
            "Le conseil relève que la croissance repose de plus en plus sur le volume de crédits, par nature non récurrent.",
          ],
        },
        {
          heading: "2. Organisation",
          paragraphs: [
            "Le conseil prend acte du départ de Mme Inès Carval, directrice financière, effectif au 30 juin 2026. Son remplacement n'est pas engagé à ce stade ; la présidente assure l'intérim.",
          ],
        },
        {
          heading: "3. Trésorerie",
          paragraphs: [
            "La trésorerie s'établit à 7,9 M€. Au rythme de dépense actuel, la société dispose d'environ dix mois de visibilité hors nouvelle levée.",
            "La présidente rappelle que la ligne de dette de 6 M€ ne pourra être tirée qu'après la réalisation de la Série B.",
          ],
        },
        {
          heading: "4. Conformité",
          paragraphs: [
            "La présidente informe le conseil de la réception, le 2 juin 2026, d'une demande d'information de l'autorité de contrôle de la consommation portant sur les allégations de neutralité carbone utilisées par certains clients.",
            "Le conseil demande une analyse de l'effet de la directive (UE) 2024/825, applicable à compter du 27 septembre 2026, sur l'activité de place de marché.",
          ],
        },
      ],
    },
    {
      key: BP,
      filename: "07_Business_plan_2026-2029.xlsx",
      title: "Business plan 2026-2029",
      category: "finance",
      format: "xlsx",
      sheets: [
        {
          name: "Plan",
          rows: [
            ["Indicateur (en euros)", "2026", "2027", "2028", "2029"],
            ["ARR abonnements SaaS (fin d'année)", 12600000, 19500000, 28000000, 37000000],
            ["Volume de crédits annualisé (fin d'année)", 7400000, 12500000, 17000000, 22000000],
            ["Indicateur « ARR » du deck (fin d'année)", 20000000, 32000000, 45000000, 59000000],
            ["Chiffre d'affaires net", 11400000, 17300000, 25400000, 34200000],
            ["Résultat d'exploitation", -7200000, -6100000, -400000, 3900000],
            ["Effectif en fin d'année (ETP)", 102, 138, 171, 196],
          ],
        },
        {
          name: "Hypothèses",
          rows: [
            ["Hypothèse", "Valeur"],
            ["Croissance annuelle de l'ARR SaaS 2027 (%)", 55],
            ["Rétention nette SaaS visée (%)", 115],
            ["Taux de commission sur crédits (%)", 12],
            ["Part du volume de crédits liée à des allégations de neutralité (%)", 70],
          ],
        },
      ],
    },
    {
      key: CAP,
      filename: "08_Table_de_capitalisation.xlsx",
      title: "Table de capitalisation au 30 septembre 2026",
      category: "juridique",
      format: "xlsx",
      sheets: [
        {
          name: "Capital",
          rows: [
            ["Actionnaire", "Actions", "Part du capital (%)"],
            ["Clémence Aubrac", 2850000, 28.5],
            ["Yanis Morel", 2150000, 21.5],
            ["Altiplano Capital (Série A)", 2600000, 26],
            ["Investisseurs d'amorçage", 1300000, 13],
            ["Salariés (BSPCE exercés et non exercés)", 1100000, 11],
            ["Total", 10000000, 100],
          ],
        },
      ],
    },
    {
      key: CONTRAT,
      filename: "09_Contrat_type_SaaS.docx",
      title: "Contrat type d'abonnement à la plateforme",
      category: "juridique",
      format: "docx",
      issuer: "Oriel Carbon SAS",
      date: "Version 2026",
      sections: [
        {
          heading: "Article 4 — Durée et résiliation",
          paragraphs: [
            "Le contrat est conclu pour une durée initiale de douze mois, renouvelable par tacite reconduction.",
            "Chaque partie peut résilier le contrat à tout moment moyennant un préavis de trois mois, sans indemnité.",
          ],
        },
        {
          heading: "Article 7 — Crédits carbone",
          paragraphs: [
            "Oriel agit en qualité d'intermédiaire. La qualité, la permanence et l'additionnalité des crédits relèvent de la seule responsabilité du porteur de projet et du standard de certification.",
            "Oriel ne garantit pas l'usage que le client fait des crédits dans sa communication.",
          ],
        },
      ],
    },
    {
      key: PRODUIT,
      filename: "10_Presentation_produit.pptx",
      title: "Présentation produit",
      category: "produit",
      format: "pptx",
      slides: [
        { title: "La plateforme Oriel en trois modules", kicker: "Produit", bullets: ["Module Mesure : import comptable, facteurs d'émission, bilan scopes 1, 2 et 3.", "Module Réduction : plans d'action, suivi des fournisseurs.", "Module Contribution : place de marché de crédits."] },
        {
          title: "Usage des modules par les clients payants",
          kicker: "Adoption",
          table: {
            headers: ["Module", "Clients payants utilisateurs", "Part"],
            rows: [
              ["Mesure", "212", "100 %"],
              ["Réduction", "47", "22 %"],
              ["Contribution", "163", "77 %"],
            ],
          },
        },
        { title: "Feuille de route 2027", kicker: "Produit", bullets: ["Connecteurs ERP supplémentaires.", "Module CSRD : génération du rapport de durabilité.", "Ouverture de la place de marché à l'Allemagne."] },
      ],
    },
    {
      key: "rep-2025t4",
      filename: "Reporting_investisseurs_T4_2025.pdf",
      title: "Reporting investisseurs — T4 2025",
      category: "reporting",
      period: "2025-T4",
      format: "report-pdf",
      issuer: "Oriel Carbon SAS",
      date: "Janvier 2026",
      sections: [
        {
          heading: "Indicateurs clés",
          table: {
            headers: ["Indicateur", "Réalisé T4 2025", "Budget"],
            rows: [
              ["ARR abonnements", "9,1 M€", "9,4 M€"],
              ["Trésorerie", "11,3 M€", "11,5 M€"],
              ["Burn mensuel moyen", "530 k€", "500 k€"],
              ["Effectif", "86 ETP", "88 ETP"],
            ],
          },
        },
        { heading: "Faits marquants", bullets: ["Signature de Groupe Marelec sur trois ans.", "Lancement de la place de marché en Belgique."] },
      ],
    },
    {
      key: "rep-2026t1",
      filename: "Reporting_investisseurs_T1_2026.xlsx",
      title: "Reporting investisseurs — T1 2026",
      category: "reporting",
      period: "2026-T1",
      format: "xlsx",
      sheets: [{ name: "T1 2026", rows: [["Indicateur", "Réalisé", "Budget"], ["ARR abonnements (euros)", 9900000, 10400000], ["Trésorerie (euros)", 9600000, 10000000], ["Burn mensuel moyen (euros)", 570000, 520000], ["Effectif (ETP)", 90, 92]] }],
    },
    {
      key: "rep-2026t2",
      filename: "Reporting_investisseurs_T2_2026.xlsx",
      title: "Reporting investisseurs — T2 2026",
      category: "reporting",
      period: "2026-T2",
      format: "xlsx",
      sheets: [{ name: "T2 2026", rows: [["Indicateur", "Réalisé", "Budget"], ["ARR abonnements (euros)", 10800000, 11500000], ["Trésorerie (euros)", 7900000, 8600000], ["Burn mensuel moyen (euros)", 580000, 540000], ["Effectif (ETP)", 94, 97]] }],
    },
    {
      key: "rep-2026t3",
      filename: "Reporting_investisseurs_T3_2026.xlsx",
      title: "Reporting investisseurs — T3 2026",
      category: "reporting",
      period: "2026-T3",
      inbox: true,
      format: "xlsx",
      sheets: [{ name: "T3 2026", rows: [["Indicateur", "Réalisé", "Budget"], ["ARR abonnements (euros)", 11600000, 12700000], ["Trésorerie (euros)", 6100000, 7300000], ["Burn mensuel moyen (euros)", 610000, 560000], ["Effectif (ETP)", 96, 101]] }],
    },
    {
      key: REVUE,
      filename: "11_Revue_independante_credits_2026-10.pdf",
      title: "Revue indépendante du portefeuille de crédits carbone",
      category: "impact",
      inbox: true,
      format: "report-pdf",
      issuer: "Cabinet Hélianthe Audit",
      date: "Rapport remis le 21 octobre 2026",
      sections: [
        {
          heading: "1. Mission",
          paragraphs: ["À la demande d'un actionnaire, le cabinet a revu les crédits carbone vendus par Oriel Carbon en 2025 et au premier semestre 2026 : origine, certification, risque de remise en cause."],
        },
        {
          heading: "2. Constats",
          paragraphs: [
            "38 % des crédits vendus en 2025 proviennent de deux projets de déforestation évitée dont la certification a été suspendue par le standard Canopée le 12 mars 2026.",
            "Oriel n'a pas informé les clients concernés de cette suspension à la date de notre revue.",
            "Aucune provision n'a été constituée pour le remplacement de ces crédits. Nous estimons le coût de remplacement à 630 milliers d'euros.",
          ],
        },
        {
          heading: "3. Exposition réglementaire",
          paragraphs: [
            "Environ 70 % du volume de crédits est acheté pour soutenir une allégation de neutralité carbone. Ces allégations sont interdites depuis le 27 septembre 2026 lorsqu'elles reposent sur la compensation.",
            "Nous considérons que l'activité de place de marché, dans sa forme actuelle, présente un risque élevé de contraction du volume dès 2027.",
          ],
        },
        {
          heading: "4. Conclusion",
          paragraphs: ["L'indicateur de tonnes évitées communiqué par la société ne peut pas être présenté comme une mesure d'impact : il ne repose ni sur une démonstration d'additionnalité ni sur une vérification indépendante."],
        },
      ],
    },
  ],

  variants: [
    /* ---------------------------------------------------------------- */
    /* v1 — le deck seul : un dossier qui a tout pour plaire             */
    /* ---------------------------------------------------------------- */
    {
      id: "v1",
      label: "Deck seul",
      requires: [DECK],
      screening: {
        brief: BRIEF_V1,
        one_liner: "Plateforme SaaS de mesure carbone et place de marché de crédits pour les ETI européennes.",
        fiche: {
          problem: { value: "Les ETI soumises à la CSRD doivent mesurer et réduire leurs émissions sans équipe ni outil dédiés.", cites: [{ doc: DECK, quote: "Une ETI de 800 salariés n'a ni expert carbone ni outil" }] },
          solution: { value: "Une plateforme en trois modules : mesure du bilan carbone, plan de réduction, achat de crédits carbone.", cites: [{ doc: DECK, quote: "Contribution : place de marché de crédits carbone certifiés, intégrée à la plateforme." }] },
          thesis: { value: "La CSRD rend le bilan carbone obligatoire. Oriel parie qu'une ETI achètera mesure, réduction et contribution chez un seul fournisseur.", cites: [{ doc: DECK, quote: "La directive CSRD impose un reporting carbone à près de 50 000 entreprises en Europe." }] },
          market: { value: "9 Md€ en Europe en 2030 : 3,8 Md€ de logiciels de comptabilité carbone, 5,2 Md€ de contribution volontaire.", detail: "Estimations de la société, sans étude nommée.", cites: [{ doc: DECK, quote: "Logiciels de comptabilité carbone : 3,8 Md€ en 2030, croissance annuelle de 27 %." }, { doc: DECK, quote: "Source : estimations Oriel à partir d'études sectorielles." }] },
          moat: { value: "Bilan automatisé à partir des données comptables et d'achats. Aucune barrière technique décrite.", cites: [{ doc: DECK, quote: "Mesure : bilan carbone automatisé à partir des données comptables et d'achats." }] },
          edge: { value: "Seul acteur de son tableau concurrentiel à couvrir mesure, réduction et contribution.", detail: "Comparaison établie par la société.", cites: [{ doc: DECK, quote: "Une avance produit face à des concurrents fragmentés" }] },
          business_model: { value: "Abonnement annuel facturé d'avance et commission sur les crédits achetés.", cites: [{ doc: DECK, quote: "Commission sur les crédits carbone achetés via la place de marché." }] },
          customers: { value: "340 clients annoncés, dont 12 groupes du SBF 120.", detail: "Le deck ne distingue pas clients payants et comptes gratuits.", cites: [{ doc: DECK, quote: "340 clients, dont 12 groupes du SBF 120." }] },
          arr: { value: "18,2 M€", detail: "À fin septembre 2026. Définition de l'ARR non précisée dans le deck.", cites: [{ doc: DECK, quote: "ARR à fin septembre 2026" }] },
          growth: { value: "+92 % sur 12 mois", cites: [{ doc: DECK, quote: "Croissance de l'ARR sur 12 mois" }] },
          gross_margin: { value: "78 %", detail: "Périmètre non précisé.", cites: [{ doc: DECK, quote: "Marge brute" }] },
          nrr: { value: "128 %", cites: [{ doc: DECK, quote: "Rétention nette (NRR)" }] },
          burn: { value: "", detail: "Non communiqué dans le deck.", cites: [] },
          runway: { value: "20 mois", cites: [{ doc: DECK, quote: "Runway avant la levée" }] },
          headcount: { value: "96 collaborateurs", cites: [{ doc: DECK, quote: "Une équipe complète, 96 collaborateurs" }] },
          team: { value: "Clémence Aubrac (présidente), Yanis Morel (directeur technique), Hugo Lestrade (directeur des opérations).", detail: "Le deck évoque une direction financière sans nommer son responsable.", cites: [{ doc: DECK, quote: "Clémence Aubrac, présidente et cofondatrice" }, { doc: DECK, quote: "Une direction financière structurée pour accompagner l'hypercroissance." }] },
          funding_history: { value: "Amorçage de 2,5 M€ en 2020 ; Série A de 12 M€ en 2022 menée par Altiplano Capital.", cites: [{ doc: DECK, quote: "amorçage de 2,5 M€ en 2020, Série A de 12 M€ en 2022 menée par Altiplano Capital" }] },
          stage: { value: "Série B de 30 M€, pré-money de 120 M€.", cites: [{ doc: DECK, quote: "Montant recherché : 30 M€, sur une valorisation pré-money de 120 M€." }] },
          geography: { value: "France ; expansion visée en Allemagne et au Benelux.", cites: [{ doc: DECK, quote: "45 % expansion Allemagne et Benelux" }] },
          impact_claim: { value: "2,4 Mt de CO2e « évitées » depuis 2020, 100 % de crédits certifiés.", detail: "Aucune méthode de calcul dans le deck.", cites: [{ doc: DECK, quote: "CO2e évitées depuis 2020" }, { doc: DECK, quote: "Crédits certifiés" }] },
        },
        red_flags: [
          { id: "impact-declaratif", severity: "majeur", category: "impact_declaratif", title: "Impact déclaratif, non mesuré", detail: "Le deck annonce 2,4 Mt de CO2e « évitées » sans méthode de calcul, sans périmètre et sans vérificateur. Le chiffre est rapporté aux émissions de 260 000 Français, ce qui ne dit rien de sa construction.", cites: [{ doc: DECK, quote: "Notre impact équivaut aux émissions annuelles de 260 000 Français." }] },
          { id: "arr-non-defini", severity: "majeur", category: "metrique_manquante", title: "ARR non défini alors que le modèle mêle abonnement et commission", detail: "Le modèle comporte une part transactionnelle (commission sur crédits). Le deck ne dit pas si elle entre dans l'ARR de 18,2 M€.", cites: [{ doc: DECK, quote: "Commission sur les crédits carbone achetés via la place de marché." }, { doc: DECK, quote: "ARR à fin septembre 2026" }] },
          { id: "burn-absent", severity: "mineur", category: "metrique_manquante", title: "Burn et trésorerie absents", detail: "Le deck donne un runway de 20 mois sans donner ni la trésorerie ni le burn mensuel.", cites: [{ doc: DECK, quote: "Runway avant la levée" }] },
          { id: "marche-source", severity: "mineur", category: "marche", title: "Taille de marché estimée par la société", detail: "Les 9 Md€ de marché reposent sur des estimations internes, sans étude citée.", cites: [{ doc: DECK, quote: "Source : estimations Oriel à partir d'études sectorielles." }] },
        ],
        questions: [
          { question: "Comment est construit l'ARR de 18,2 M€ : quelle part vient des abonnements, quelle part des crédits carbone ?", why: "Tranche la question du revenu réellement récurrent, donc du multiple payé.", topic: "finance" },
          { question: "Comment sont calculées les 2,4 Mt de CO2e « évitées » et qui les a vérifiées ?", why: "Détermine si l'impact annoncé est défendable.", topic: "impact" },
          { question: "Quelle est la marge brute par ligne de revenu (abonnement, commission) ?", why: "Une marge de 78 % sur une activité de négoce de crédits serait atypique.", topic: "finance" },
          { question: "Sur les 340 clients, combien paient un abonnement aujourd'hui ?", why: "Mesure la base installée réelle et le contrat moyen.", topic: "commercial" },
          { question: "Quelle est la trésorerie au 30 septembre 2026 et le burn mensuel du dernier trimestre ?", why: "Permet de recalculer le runway annoncé de 20 mois.", topic: "finance" },
          { question: "Quel est le poids du premier client et des cinq premiers dans le revenu ?", why: "Le deck affirme l'absence de concentration sans la chiffrer.", topic: "commercial" },
          { question: "Comment calculez-vous le NRR de 128 % : inclut-il le volume de crédits ?", why: "Un NRR porté par du transactionnel ne prédit pas le revenu futur.", topic: "finance" },
          { question: "Qui dirige la finance aujourd'hui ?", why: "Le deck parle d'une direction financière sans nommer personne.", topic: "equipe" },
          { question: "Quel effet attendez-vous de l'interdiction européenne des allégations de neutralité carbone sur la place de marché ?", why: "Le troisième module en dépend directement.", topic: "juridique" },
          { question: "Combien de clients ont effectivement réduit leurs émissions depuis qu'ils utilisent la plateforme ?", why: "C'est la seule mesure d'impact attribuable au logiciel.", topic: "impact" },
        ],
      },
      memo: {
        sections: {
          risks: [
            { t: "Définition de l'ARR à confirmer : le modèle comporte une commission sur crédits dont le poids dans les 18,2 M€ n'est pas précisé.", bullet: true, cites: [{ doc: DECK, quote: "ARR à fin septembre 2026" }] },
            { t: "Impact non démontré : 2,4 Mt « évitées » sans méthode ni vérification.", bullet: true, cites: [{ doc: DECK, quote: "CO2e évitées depuis 2020" }] },
            { t: "Mitigation : conditionner la poursuite à l'ouverture de la data room (KPI par ligne de revenu, note méthodologique d'impact).", bullet: true },
          ],
          summary: [
            { t: "Oriel Carbon vend aux ETI une plateforme de mesure carbone et une place de marché de crédits. Le deck affiche 18,2 M€ d'ARR, en hausse de 92 % sur un an, et recherche 30 M€ en Série B sur 120 M€ de pré-money.", cites: [{ doc: DECK, quote: "Montant recherché : 30 M€, sur une valorisation pré-money de 120 M€." }, { doc: DECK, quote: "Croissance de l'ARR sur 12 mois" }] },
            { t: "À ce stade, seul le deck est disponible. Ce brouillon ne peut pas fonder une décision : les sections chiffrées reprennent des données non recoupées." },
          ],
          open_questions: [
            { t: "Composition de l'ARR par ligne de revenu.", bullet: true },
            { t: "Méthode et vérification de l'indicateur d'impact.", bullet: true },
            { t: "Trésorerie et burn à date.", bullet: true },
          ],
        },
      },
    },

    /* ---------------------------------------------------------------- */
    /* v2 — la data room contredit le deck                               */
    /* ---------------------------------------------------------------- */
    {
      id: "v2",
      label: "Deck et data room",
      requires: [DECK, KPI, COMPTES, CLIENTS, NOTE, PV],
      extends: "v1",
      change: {
        headline: "parce que l'ARR réellement récurrent est de 11,6 M€ et non de 18,2 M€, et que l'indicateur d'impact est le cumul des crédits vendus.",
        reasons: [
          { field: "Business model prouvé", reason: "L'« ARR » du deck additionne 11,6 M€ d'abonnements et 6,6 M€ de volume de crédits annualisé. La croissance des abonnements est de 40 %, pas de 92 %.", cites: [{ doc: KPI, quote: "Indicateur « ARR » du deck (SaaS + volume annualisé)" }] },
          { field: "Impact-native", reason: "Les « tonnes évitées » sont le nombre de crédits vendus. Aucune réduction réalisée par les clients n'est mesurée.", cites: [{ doc: NOTE, quote: "correspond au cumul des crédits carbone vendus via la place de marché depuis 2020" }] },
          { field: "Stade et ticket", reason: "Rapportée à l'ARR récurrent, la valorisation demandée passe de 6,6 à 10,3 fois l'ARR.", cites: [{ doc: KPI, quote: "ARR abonnements SaaS (fin de période)" }] },
        ],
      },
      screening: {
        brief: BRIEF_V2,
        fiche: {
          customers: { value: "212 clients payants sur 340 comptes ; le premier pèse 19 % de l'ARR.", detail: "128 comptes sont gratuits. 3 clients payants appartiennent à un groupe du SBF 120, contre 12 annoncés.", cites: [{ doc: CLIENTS, quote: "Clients payants (abonnement actif) | 212" }, { doc: CLIENTS, quote: "Part du premier client dans l'ARR SaaS (%) | 19" }, { doc: CLIENTS, quote: "Clients appartenant à un groupe du SBF 120 | 3" }] },
          arr: { value: "11,6 M€ d'abonnements (18,2 M€ affichés dans le deck)", detail: "Le deck ajoute 6,6 M€ de volume de crédits annualisé, dont seule la commission de 12 % est un revenu.", cites: [{ doc: KPI, quote: "ARR abonnements SaaS (fin de période) | 8 300 000 | 9 100 000 | 9 900 000 | 10 800 000 | 11 600 000" }, { doc: KPI, quote: "Volume de crédits annualisé (trimestre x 4) | 1 200 000 | 3 600 000 | 4 800 000 | 5 800 000 | 6 600 000" }, { doc: DECK, quote: "ARR à fin septembre 2026" }] },
          growth: { value: "+40 % sur 12 mois pour les abonnements (+92 % affichés)", detail: "De 8,3 M€ à 11,6 M€ entre T3 2025 et T3 2026.", cites: [{ doc: KPI, quote: "ARR abonnements SaaS (fin de période) | 8 300 000 | 9 100 000 | 9 900 000 | 10 800 000 | 11 600 000" }] },
          gross_margin: { value: "79 % sur les abonnements ; 55 % sur le périmètre affiché dans le deck", detail: "La commission sur crédits est de 12 % du volume.", cites: [{ doc: KPI, quote: "Marge brute SaaS (%) | 79" }, { doc: KPI, quote: "Taux de commission moyen sur crédits (%) | 12" }] },
          nrr: { value: "104 % sur les abonnements (128 % affichés)", detail: "Le chiffre du deck inclut le volume de crédits. Rétention brute : 89 %.", cites: [{ doc: KPI, quote: "Rétention nette abonnements SaaS, 12 mois glissants (%) | 107 | 106 | 105 | 104 | 104" }, { doc: KPI, quote: "Rétention nette y compris volume de crédits (%) | 119 | 131 | 133 | 130 | 128" }] },
          burn: { value: "610 k€ par mois au T3 2026", cites: [{ doc: KPI, quote: "Burn mensuel moyen du trimestre | 480 000 | 530 000 | 570 000 | 580 000 | 610 000" }] },
          runway: { value: "10 mois (20 mois affichés)", detail: "6,1 M€ de trésorerie pour 610 k€ de burn mensuel. Les 20 mois supposent le tirage d'une dette conditionnée à la levée.", cites: [{ doc: KPI, quote: "Trésorerie disponible en fin de période | 12 900 000 | 11 300 000 | 9 600 000 | 7 900 000 | 6 100 000" }, { doc: PV, quote: "la société dispose d'environ dix mois de visibilité hors nouvelle levée" }] },
          moat: { value: "Import comptable et facteurs d'émission standards. Aucune barrière technique documentée.", detail: "La data room ne mentionne ni brevet ni donnée propriétaire.", cites: [{ doc: PRODUIT, quote: "Module Mesure : import comptable, facteurs d'émission, bilan scopes 1, 2 et 3." }] },
          edge: { value: "L'offre « trois en un » tient sur deux modules : Mesure (100 % des clients payants) et Contribution (77 %). Réduction : 22 %.", cites: [{ doc: PRODUIT, quote: "Réduction | 47 | 22 %" }, { doc: PRODUIT, quote: "Contribution | 163 | 77 %" }] },
          team: { value: "Clémence Aubrac (présidente), Yanis Morel (directeur technique), Hugo Lestrade (directeur des opérations). Pas de directeur financier depuis le 30 juin 2026.", cites: [{ doc: PV, quote: "Son remplacement n'est pas engagé à ce stade ; la présidente assure l'intérim." }] },
          impact_claim: { value: "Les 2,4 Mt « évitées » sont le cumul des crédits vendus ; 61 % viennent de projets de déforestation évitée.", detail: "Aucune vérification indépendante.", cites: [{ doc: NOTE, quote: "correspond au cumul des crédits carbone vendus via la place de marché depuis 2020" }, { doc: NOTE, quote: "Déforestation évitée (standard Canopée) | 61 %" }] },
        },
        red_flags: [
          { id: "arr-gonfle", severity: "critique", category: "incoherence_chiffres", title: "ARR : 18,2 M€ dans le deck, 11,6 M€ dans l'export de KPI", detail: "L'indicateur du deck additionne l'ARR des abonnements (11,6 M€) et le volume brut de crédits du trimestre multiplié par quatre (6,6 M€). Les comptes 2025 précisent que ce volume n'est pas un chiffre d'affaires : seule la commission de 12 % l'est.", cites: [{ doc: DECK, quote: "ARR à fin septembre 2026" }, { doc: KPI, quote: "Indicateur « ARR » du deck (SaaS + volume annualisé) | 9 500 000 | 12 700 000 | 14 700 000 | 16 600 000 | 18 200 000" }, { doc: COMPTES, quote: "Ce montant ne constitue pas un chiffre d'affaires de la société." }] },
          { id: "impact-volume", severity: "critique", category: "impact_declaratif", title: "Les « tonnes évitées » sont des crédits vendus", detail: "La note méthodologique compte un crédit vendu pour une tonne évitée, sans analyse d'additionnalité et sans vérification par un tiers. 61 % des crédits viennent de projets de déforestation évitée.", cites: [{ doc: DECK, quote: "CO2e évitées depuis 2020" }, { doc: NOTE, quote: "correspond au cumul des crédits carbone vendus via la place de marché depuis 2020" }, { doc: NOTE, quote: "Les indicateurs d'impact n'ont pas fait l'objet d'une vérification par un tiers indépendant." }] },
          { id: "nrr-perimetre", severity: "majeur", category: "incoherence_chiffres", title: "NRR : 128 % dans le deck, 104 % sur les abonnements", detail: "Le NRR de 128 % inclut le volume de crédits. Sur les seuls abonnements, la rétention nette est de 104 % et la rétention brute de 89 %.", cites: [{ doc: DECK, quote: "Rétention nette (NRR)" }, { doc: KPI, quote: "Rétention nette abonnements SaaS, 12 mois glissants (%) | 107 | 106 | 105 | 104 | 104" }] },
          { id: "revenu-brut", severity: "majeur", category: "incoherence_chiffres", title: "Revenus 2025 : 9,7 M€ dans le deck, 8,2 M€ dans les comptes", detail: "Le deck présente le volume brut de crédits comme un revenu. Les comptes annuels retiennent un chiffre d'affaires net de 8 248 k€.", cites: [{ doc: DECK, quote: "Revenus 2025 : 9,7 M€." }, { doc: COMPTES, quote: "Chiffre d'affaires net | 8 248 | 5 651" }] },
          { id: "runway", severity: "majeur", category: "incoherence_chiffres", title: "Runway : 20 mois dans le deck, 10 mois selon le conseil", detail: "La trésorerie est de 6,1 M€ pour un burn de 610 k€ par mois. Les 20 mois supposent le tirage d'une dette de 6 M€ conditionnée à la réalisation de la Série B.", cites: [{ doc: DECK, quote: "Runway avant la levée" }, { doc: PV, quote: "la société dispose d'environ dix mois de visibilité hors nouvelle levée" }, { doc: COMPTES, quote: "Son tirage est conditionné à la réalisation d'une augmentation de capital d'au moins 20 millions d'euros." }] },
          { id: "clients", severity: "majeur", category: "incoherence_chiffres", title: "Clients : 340 annoncés, 212 payants ; concentration non signalée", detail: "128 comptes sont gratuits. Le premier client représente 19 % de l'ARR et les cinq premiers 41 %, alors que le deck affirme qu'aucun client ne pèse significativement. 3 clients payants appartiennent à un groupe du SBF 120, contre 12 annoncés.", cites: [{ doc: DECK, quote: "Aucun client ne représente une part significative du revenu." }, { doc: CLIENTS, quote: "Comptes gratuits (essai ou offre découverte) | 128" }, { doc: CLIENTS, quote: "Part des cinq premiers clients dans l'ARR SaaS (%) | 41" }] },
          { id: "cfo", severity: "majeur", category: "gouvernance", title: "Pas de directeur financier depuis juin 2026", detail: "Le deck évoque une direction financière structurée. Le procès-verbal du conseil acte le départ de la directrice financière au 30 juin 2026, sans remplacement engagé.", cites: [{ doc: DECK, quote: "Une direction financière structurée pour accompagner l'hypercroissance." }, { doc: PV, quote: "Le conseil prend acte du départ de Mme Inès Carval, directrice financière, effectif au 30 juin 2026." }] },
          { id: "reglementaire", severity: "majeur", category: "juridique", title: "Demande d'information d'une autorité sur les allégations de neutralité", detail: "Le conseil a été informé d'une demande d'information reçue le 2 juin 2026. Le business plan indique que 70 % du volume de crédits est lié à des allégations de neutralité.", cites: [{ doc: PV, quote: "d'une demande d'information de l'autorité de contrôle de la consommation portant sur les allégations de neutralité carbone" }, { doc: BP, quote: "Part du volume de crédits liée à des allégations de neutralité (%) | 70" }] },
        ],
        questions: [
          { question: "Pourquoi présenter comme ARR un volume de crédits dont vos propres comptes disent qu'il n'est pas un chiffre d'affaires ?", why: "Teste la sincérité de la présentation et la maîtrise des métriques par la présidente.", topic: "finance" },
          { question: "Quelle part du volume de crédits 2027 restera vendable après l'interdiction des allégations de neutralité fondées sur la compensation ?", why: "70 % du volume y est lié selon le business plan.", topic: "juridique" },
          { question: "Où en est la demande d'information reçue le 2 juin 2026 et quels clients sont visés ?", why: "Mesure le risque de sanction et de réputation.", topic: "juridique" },
          { question: "Pourquoi la rétention brute des abonnements baisse-t-elle de 91 % à 89 % en un an ?", why: "Signale un problème de valeur perçue du module de mesure.", topic: "commercial" },
          { question: "Quel est le plan si Groupe Marelec (19 % de l'ARR, échéance mars 2027) ne renouvelle pas ?", why: "Un seul contrat représente un cinquième du revenu récurrent.", topic: "commercial" },
          { question: "Qui remplace la directrice financière, et quand ?", why: "Aucune Série B ne se clôt sans direction financière.", topic: "equipe" },
          { question: "Quelles réductions d'émissions pouvez-vous démontrer chez les 47 clients qui ont un plan de réduction ?", why: "C'est la seule base possible d'un indicateur d'impact attribuable.", topic: "impact" },
          { question: "Quelle exposition avez-vous aux crédits de déforestation évitée du standard Canopée, projet par projet ?", why: "61 % des crédits vendus en dépendent.", topic: "impact" },
          { question: "Avec dix mois de trésorerie, quel est le plan sans Série B au premier trimestre 2027 ?", why: "Évalue le rapport de force dans la négociation et le risque de pont.", topic: "finance" },
          { question: "Seriez-vous prêts à lever sur la base de l'ARR des abonnements, soit 11,6 M€ ?", why: "Fixe la base de valorisation acceptable.", topic: "finance" },
        ],
      },
      memo: {
        sections: {
          risks: [
            { t: "ARR surévalué de 57 %. Le deck affiche 18,2 M€ ; l'ARR des abonnements est de 11,6 M€. L'écart est un volume de crédits annualisé qui n'est pas un revenu de la société.", bullet: true, cites: [{ doc: KPI, quote: "Indicateur « ARR » du deck (SaaS + volume annualisé) | 9 500 000 | 12 700 000 | 14 700 000 | 16 600 000 | 18 200 000" }, { doc: COMPTES, quote: "Ce montant ne constitue pas un chiffre d'affaires de la société." }] },
            { t: "Impact non défendable en l'état. Les 2,4 Mt « évitées » sont des crédits vendus, à 61 % issus de projets de déforestation évitée, sans additionnalité vérifiée ni audit.", bullet: true, cites: [{ doc: NOTE, quote: "Déforestation évitée (standard Canopée) | 61 %" }, { doc: NOTE, quote: "Les indicateurs d'impact n'ont pas fait l'objet d'une vérification par un tiers indépendant." }] },
            { t: "Risque réglementaire sur la place de marché. 70 % du volume de crédits soutient des allégations de neutralité désormais interdites ; une autorité a ouvert une demande d'information en juin 2026.", bullet: true, cites: [{ doc: BP, quote: "Part du volume de crédits liée à des allégations de neutralité (%) | 70" }, { doc: PV, quote: "d'une demande d'information de l'autorité de contrôle de la consommation portant sur les allégations de neutralité carbone" }] },
            { t: "Trésorerie courte et gouvernance financière vacante. Dix mois de visibilité, pas de directeur financier depuis le 30 juin 2026.", bullet: true, cites: [{ doc: PV, quote: "la société dispose d'environ dix mois de visibilité hors nouvelle levée" }, { doc: PV, quote: "Son remplacement n'est pas engagé à ce stade ; la présidente assure l'intérim." }] },
            { t: "Concentration client. Groupe Marelec pèse 19 % de l'ARR et son contrat arrive à échéance le 31 mars 2027.", bullet: true, cites: [{ doc: CLIENTS, quote: "Groupe Marelec | 2 204 000 | Payant | 2027-03-31" }] },
            { t: "Mitigations possibles : valoriser sur l'ARR des abonnements ; conditionner l'investissement au recrutement d'un directeur financier, à un audit des crédits et à un indicateur d'impact fondé sur les réductions mesurées chez les clients.", bullet: true },
          ],
          summary: [
            { t: "Oriel Carbon vend aux ETI une plateforme de mesure carbone par abonnement et une place de marché de crédits. La société recherche 30 M€ sur 120 M€ de pré-money.", cites: [{ doc: DECK, quote: "Montant recherché : 30 M€, sur une valorisation pré-money de 120 M€." }] },
            { t: "L'activité logicielle est réelle : 11,6 M€ d'ARR d'abonnements, +40 % sur un an, 79 % de marge brute, 212 clients payants. Elle est de qualité moyenne : rétention nette de 104 %, rétention brute de 89 %.", cites: [{ doc: KPI, quote: "ARR abonnements SaaS (fin de période) | 8 300 000 | 9 100 000 | 9 900 000 | 10 800 000 | 11 600 000" }, { doc: KPI, quote: "Rétention brute abonnements SaaS, 12 mois glissants (%) | 91 | 90 | 90 | 89 | 89" }, { doc: CLIENTS, quote: "Clients payants (abonnement actif) | 212" }] },
            { t: "Le deck présente un dossier différent : 18,2 M€ d'ARR, +92 %, NRR de 128 %, 20 mois de runway, 2,4 Mt de CO2e évitées. Chacun de ces chiffres est contredit par la data room.", cites: [{ doc: DECK, quote: "ARR à fin septembre 2026" }, { doc: DECK, quote: "Runway avant la levée" }] },
            { t: "Recommandation du brouillon : ne pas présenter au comité en l'état. Le dossier ne satisfait ni le critère de business model prouvé ni celui d'impact-native." },
          ],
          thesis: [
            { t: "La thèse d'origine tenait en une phrase : la CSRD crée une demande obligatoire de mesure carbone chez les ETI, et Oriel la capte avec un logiciel à forte marge.", cites: [{ doc: DECK, quote: "La directive CSRD impose un reporting carbone à près de 50 000 entreprises en Europe." }] },
            { t: "Ce qui en reste après la data room : un éditeur de mesure carbone de 11,6 M€ d'ARR, dont la croissance ralentit (ARR en retrait de 6 % sur le budget au T2 2026) et dont le relais de croissance, la place de marché, est exposé à un changement de réglementation.", cites: [{ doc: PV, quote: "L'ARR des abonnements atteint 10,8 M€, en retrait de 6 % par rapport au budget." }] },
          ],
          market: [
            { t: "Le deck chiffre le marché à 9 Md€ en 2030, dont 3,8 Md€ pour les logiciels de comptabilité carbone. Ces montants sont des estimations de la société, sans étude citée.", cites: [{ doc: DECK, quote: "Logiciels de comptabilité carbone : 3,8 Md€ en 2030, croissance annuelle de 27 %." }, { doc: DECK, quote: "Source : estimations Oriel à partir d'études sectorielles." }] },
            { t: "Le segment de la contribution (5,2 Md€ selon le deck) est celui que la directive (UE) 2024/825 fragilise.", cites: [{ doc: DECK, quote: "Marché volontaire de la contribution carbone en Europe : 5,2 Md€ en 2030." }, { doc: PV, quote: "directive (UE) 2024/825, applicable à compter du 27 septembre 2026" }] },
          ],
          competition: [
            { t: "Le deck positionne Oriel comme seul acteur couvrant mesure, réduction et contribution. L'usage réel est plus étroit : 100 % des clients payants utilisent la mesure, 22 % la réduction.", cites: [{ doc: PRODUIT, quote: "Mesure | 212 | 100 %" }, { doc: PRODUIT, quote: "Réduction | 47 | 22 %" }] },
            { t: "La data room ne contient ni analyse concurrentielle ni données de gains et pertes face aux éditeurs de comptabilité carbone. Comparables de valorisation : non documentés, à construire." },
          ],
          traction: [
            { t: "ARR des abonnements : 8,3 M€ au T3 2025, 11,6 M€ au T3 2026, soit +40 %. La hausse trimestrielle passe de 0,9 M€ à 0,8 M€ entre le T2 et le T3 2026.", cites: [{ doc: KPI, quote: "ARR abonnements SaaS (fin de période) | 8 300 000 | 9 100 000 | 9 900 000 | 10 800 000 | 11 600 000" }] },
            { t: "24 clients payants perdus sur douze mois glissants, contre 14 un an plus tôt.", cites: [{ doc: KPI, quote: "Clients payants perdus sur 12 mois glissants | 14 | 17 | 19 | 22 | 24" }] },
            { t: "Le contrat type est résiliable à tout moment avec trois mois de préavis : l'ARR est moins engagé qu'un contrat annuel ferme.", cites: [{ doc: CONTRAT, quote: "Chaque partie peut résilier le contrat à tout moment moyennant un préavis de trois mois, sans indemnité." }] },
          ],
          unit_economics: [
            { t: "Marge brute de 79 % sur les abonnements. Commission de 12 % sur le volume de crédits : au T3 2026, 198 k€ de commission pour 1,65 M€ de volume.", cites: [{ doc: KPI, quote: "Marge brute SaaS (%) | 79" }, { doc: KPI, quote: "Commission nette sur crédits du trimestre | 36 000 | 108 000 | 144 000 | 174 000 | 198 000" }] },
            { t: "Contrat moyen recalculé : 11,6 M€ pour 212 clients payants, soit 55 k€, cohérent avec les 54 k€ du deck.", cites: [{ doc: CLIENTS, quote: "ARR abonnements SaaS total (euros) | 11 600 000" }, { doc: DECK, quote: "Contrat annuel moyen" }] },
            { t: "Burn de 610 k€ par mois au T3 2026, en hausse chaque trimestre depuis un an. Le coût d'acquisition et son retour (14 mois selon le deck) ne sont pas documentés en data room.", cites: [{ doc: KPI, quote: "Burn mensuel moyen du trimestre | 480 000 | 530 000 | 570 000 | 580 000 | 610 000" }] },
          ],
          team: [
            { t: "Deux cofondateurs détiennent 50 % du capital : Clémence Aubrac (28,5 %) et Yanis Morel (21,5 %).", cites: [{ doc: CAP, quote: "Clémence Aubrac | 2 850 000 | 28,5" }, { doc: CAP, quote: "Yanis Morel | 2 150 000 | 21,5" }] },
            { t: "La directrice financière a quitté la société le 30 juin 2026. Son remplacement n'est pas engagé, alors que le deck décrit une direction financière structurée.", cites: [{ doc: PV, quote: "Le conseil prend acte du départ de Mme Inès Carval, directrice financière, effectif au 30 juin 2026." }] },
          ],
          terms: [
            { t: "Demande de la société : 30 M€ sur 120 M€ de pré-money, soit 10,3 fois l'ARR des abonnements.", cites: [{ doc: DECK, quote: "Montant recherché : 30 M€, sur une valorisation pré-money de 120 M€." }, { doc: CLIENTS, quote: "ARR abonnements SaaS total (euros) | 11 600 000" }] },
            { t: "Si le dossier devait être poursuivi : valorisation assise sur l'ARR des abonnements, recrutement d'un directeur financier en condition suspensive, audit indépendant des crédits, engagement sur un indicateur d'impact vérifié." },
          ],
          open_questions: [
            { t: "Statut de certification des projets de déforestation évitée à date.", bullet: true },
            { t: "Issue de la demande d'information reçue le 2 juin 2026.", bullet: true, cites: [{ doc: PV, quote: "réception, le 2 juin 2026, d'une demande d'information" }] },
            { t: "Renouvellement de Groupe Marelec en mars 2027.", bullet: true, cites: [{ doc: CLIENTS, quote: "Groupe Marelec | 2 204 000 | Payant | 2027-03-31" }] },
            { t: "Coût d'acquisition client et cycle de vente : non documentés.", bullet: true },
          ],
        },
      },
    },

    /* ---------------------------------------------------------------- */
    /* v3 — la revue indépendante des crédits (déposée en direct)        */
    /* ---------------------------------------------------------------- */
    {
      id: "v3",
      label: "Avec la revue indépendante des crédits",
      requires: [DECK, KPI, COMPTES, CLIENTS, NOTE, PV, REVUE],
      extends: "v2",
      change: {
        headline: "parce qu'une revue indépendante établit que 38 % des crédits vendus en 2025 viennent de projets dont la certification est suspendue.",
        reasons: [
          { field: "Impact-native", reason: "38 % des crédits 2025 proviennent de deux projets suspendus le 12 mars 2026 ; les clients n'ont pas été informés.", cites: [{ doc: REVUE, quote: "38 % des crédits vendus en 2025 proviennent de deux projets de déforestation évitée dont la certification a été suspendue" }] },
          { field: "Business model prouvé", reason: "Le cabinet anticipe une contraction du volume de la place de marché dès 2027 et chiffre à 630 k€ un coût de remplacement non provisionné.", cites: [{ doc: REVUE, quote: "Nous estimons le coût de remplacement à 630 milliers d'euros." }] },
          { field: "Nouveau red flag", reason: "La revue indépendante confirme le point d'attention sur la qualité des crédits vendus.", cites: [{ doc: REVUE, quote: "Oriel n'a pas informé les clients concernés de cette suspension à la date de notre revue." }] },
        ],
      },
      screening: {
        brief: BRIEF_V3,
        fiche: {
          impact_claim: { value: "Indicateur non recevable : 38 % des crédits 2025 issus de projets dont la certification est suspendue.", detail: "Conclusion du cabinet Hélianthe Audit, 21 octobre 2026.", cites: [{ doc: REVUE, quote: "L'indicateur de tonnes évitées communiqué par la société ne peut pas être présenté comme une mesure d'impact" }, { doc: REVUE, quote: "38 % des crédits vendus en 2025 proviennent de deux projets de déforestation évitée dont la certification a été suspendue" }] },
        },
        red_flags: [
          { id: "credits-suspendus", severity: "critique", category: "impact_declaratif", title: "38 % des crédits 2025 issus de projets à la certification suspendue", detail: "Deux projets de déforestation évitée ont été suspendus le 12 mars 2026. Oriel n'a pas informé les clients concernés. Le deck affirme toujours 100 % de crédits certifiés.", cites: [{ doc: REVUE, quote: "38 % des crédits vendus en 2025 proviennent de deux projets de déforestation évitée dont la certification a été suspendue" }, { doc: REVUE, quote: "Oriel n'a pas informé les clients concernés de cette suspension à la date de notre revue." }, { doc: DECK, quote: "Crédits certifiés" }] },
          { id: "passif", severity: "critique", category: "juridique", title: "Passif de 630 k€ non provisionné", detail: "Le cabinet estime à 630 k€ le coût de remplacement des crédits. Les comptes 2025 ne comportent aucune provision à ce titre.", cites: [{ doc: REVUE, quote: "Nous estimons le coût de remplacement à 630 milliers d'euros." }, { doc: COMPTES, quote: "La société n'a constitué aucune provision au titre du remplacement éventuel de crédits carbone" }] },
          { id: "arr-gonfle", severity: "critique", category: "incoherence_chiffres", title: "ARR : 18,2 M€ dans le deck, 11,6 M€ dans l'export de KPI", detail: "L'indicateur du deck additionne l'ARR des abonnements (11,6 M€) et le volume brut de crédits du trimestre multiplié par quatre (6,6 M€). Les comptes 2025 précisent que ce volume n'est pas un chiffre d'affaires.", cites: [{ doc: DECK, quote: "ARR à fin septembre 2026" }, { doc: KPI, quote: "Indicateur « ARR » du deck (SaaS + volume annualisé) | 9 500 000 | 12 700 000 | 14 700 000 | 16 600 000 | 18 200 000" }, { doc: COMPTES, quote: "Ce montant ne constitue pas un chiffre d'affaires de la société." }] },
          { id: "impact-volume", severity: "critique", category: "impact_declaratif", title: "Les « tonnes évitées » sont des crédits vendus", detail: "Constat confirmé par la revue indépendante : l'indicateur ne repose ni sur une démonstration d'additionnalité ni sur une vérification.", cites: [{ doc: NOTE, quote: "correspond au cumul des crédits carbone vendus via la place de marché depuis 2020" }, { doc: REVUE, quote: "il ne repose ni sur une démonstration d'additionnalité ni sur une vérification indépendante" }] },
          { id: "reglementaire", severity: "critique", category: "juridique", title: "70 % du volume de crédits adossé à des allégations interdites", detail: "Le cabinet anticipe une contraction du volume dès 2027. Une autorité de contrôle a adressé une demande d'information en juin 2026.", cites: [{ doc: REVUE, quote: "Environ 70 % du volume de crédits est acheté pour soutenir une allégation de neutralité carbone." }, { doc: PV, quote: "d'une demande d'information de l'autorité de contrôle de la consommation portant sur les allégations de neutralité carbone" }] },
          { id: "nrr-perimetre", severity: "majeur", category: "incoherence_chiffres", title: "NRR : 128 % dans le deck, 104 % sur les abonnements", detail: "Le NRR de 128 % inclut le volume de crédits. Sur les seuls abonnements, la rétention nette est de 104 % et la rétention brute de 89 %.", cites: [{ doc: DECK, quote: "Rétention nette (NRR)" }, { doc: KPI, quote: "Rétention nette abonnements SaaS, 12 mois glissants (%) | 107 | 106 | 105 | 104 | 104" }] },
          { id: "runway", severity: "majeur", category: "incoherence_chiffres", title: "Runway : 20 mois dans le deck, 10 mois selon le conseil", detail: "Trésorerie de 6,1 M€ pour un burn de 610 k€ par mois. Les 20 mois supposent une dette conditionnée à la Série B.", cites: [{ doc: DECK, quote: "Runway avant la levée" }, { doc: PV, quote: "la société dispose d'environ dix mois de visibilité hors nouvelle levée" }] },
          { id: "clients", severity: "majeur", category: "incoherence_chiffres", title: "Clients : 340 annoncés, 212 payants ; concentration non signalée", detail: "Le premier client représente 19 % de l'ARR et les cinq premiers 41 %.", cites: [{ doc: DECK, quote: "Aucun client ne représente une part significative du revenu." }, { doc: CLIENTS, quote: "Part des cinq premiers clients dans l'ARR SaaS (%) | 41" }] },
          { id: "cfo", severity: "majeur", category: "gouvernance", title: "Pas de directeur financier depuis juin 2026", detail: "Départ acté par le conseil, sans remplacement engagé.", cites: [{ doc: PV, quote: "Le conseil prend acte du départ de Mme Inès Carval, directrice financière, effectif au 30 juin 2026." }] },
        ],
      },
      memo: {
        sections: {
          risks: [
            { t: "Crédits suspendus. 38 % des crédits vendus en 2025 viennent de deux projets dont la certification est suspendue depuis le 12 mars 2026. Les clients ne sont pas informés ; le coût de remplacement, estimé à 630 k€, n'est pas provisionné.", bullet: true, cites: [{ doc: REVUE, quote: "38 % des crédits vendus en 2025 proviennent de deux projets de déforestation évitée dont la certification a été suspendue" }, { doc: REVUE, quote: "Nous estimons le coût de remplacement à 630 milliers d'euros." }] },
            { t: "ARR surévalué de 57 %. Le deck affiche 18,2 M€ ; l'ARR des abonnements est de 11,6 M€.", bullet: true, cites: [{ doc: KPI, quote: "Indicateur « ARR » du deck (SaaS + volume annualisé) | 9 500 000 | 12 700 000 | 14 700 000 | 16 600 000 | 18 200 000" }] },
            { t: "Place de marché menacée. 70 % du volume soutient des allégations de neutralité interdites depuis le 27 septembre 2026 ; le cabinet anticipe une contraction dès 2027.", bullet: true, cites: [{ doc: REVUE, quote: "présente un risque élevé de contraction du volume dès 2027" }] },
            { t: "Impact non recevable, selon un tiers indépendant.", bullet: true, cites: [{ doc: REVUE, quote: "L'indicateur de tonnes évitées communiqué par la société ne peut pas être présenté comme une mesure d'impact" }] },
            { t: "Trésorerie de dix mois et absence de directeur financier.", bullet: true, cites: [{ doc: PV, quote: "la société dispose d'environ dix mois de visibilité hors nouvelle levée" }] },
            { t: "Mitigation : aucune ne rend le dossier présentable en l'état. Une reprise supposerait la cession ou l'arrêt de la place de marché et une valorisation sur le seul logiciel.", bullet: true },
          ],
          summary: [
            { t: "Recommandation du brouillon : écarter. Le premier critère d'abandon posé avant la revue est rempli : 38 % des crédits vendus en 2025 proviennent de projets à la certification suspendue.", cites: [{ doc: REVUE, quote: "38 % des crédits vendus en 2025 proviennent de deux projets de déforestation évitée dont la certification a été suspendue" }] },
            { t: "L'activité logicielle reste réelle (11,6 M€ d'ARR d'abonnements, +40 %, 212 clients payants), mais elle ne justifie ni le prix demandé ni la qualification d'impact.", cites: [{ doc: KPI, quote: "ARR abonnements SaaS (fin de période) | 8 300 000 | 9 100 000 | 9 900 000 | 10 800 000 | 11 600 000" }, { doc: CLIENTS, quote: "Clients payants (abonnement actif) | 212" }] },
          ],
        },
      },
    },
  ],

  qa: [
    { id: "oriel-q1", question: "Quel est l'ARR réellement récurrent d'Oriel à fin septembre 2026 ?", answerable: true, answer: "11,6 M€. C'est l'ARR des abonnements SaaS au T3 2026. Les 18,2 M€ du deck y ajoutent 6,6 M€ de volume de crédits annualisé, qui n'est pas un revenu récurrent.", cites: [{ doc: KPI, quote: "ARR abonnements SaaS (fin de période) | 8 300 000 | 9 100 000 | 9 900 000 | 10 800 000 | 11 600 000" }, { doc: KPI, quote: "Volume de crédits annualisé (trimestre x 4) | 1 200 000 | 3 600 000 | 4 800 000 | 5 800 000 | 6 600 000" }], must_include: ["11,6"] },
    { id: "oriel-q2", question: "Combien de clients paient un abonnement et quel est le poids du premier client ?", answerable: true, answer: "212 clients paient un abonnement, sur 340 comptes. Le premier client, Groupe Marelec, représente 19 % de l'ARR des abonnements (2,2 M€) ; les cinq premiers en représentent 41 %.", cites: [{ doc: CLIENTS, quote: "Clients payants (abonnement actif) | 212" }, { doc: CLIENTS, quote: "Part du premier client dans l'ARR SaaS (%) | 19" }, { doc: CLIENTS, quote: "Groupe Marelec | 2 204 000 | Payant | 2027-03-31" }], must_include: ["212", "19"] },
    { id: "oriel-q31", question: "Qui compose l'équipe et quel est le parcours des cofondateurs ?", answerable: true, answer: "Trois dirigeants sont présentés. Clémence Aubrac, présidente et cofondatrice, vient de dix ans de conseil en stratégie climat. Yanis Morel, directeur technique et cofondateur, a dirigé la data d'un énergéticien européen. Hugo Lestrade, directeur des opérations, a dirigé le commerce d'un éditeur SaaS. Le deck évoque une direction financière sans nommer son responsable.", cites: [{ doc: DECK, quote: "Clémence Aubrac, présidente et cofondatrice" }, { doc: DECK, quote: "Yanis Morel, directeur technique et cofondateur" }, { doc: DECK, quote: "Une direction financière structurée pour accompagner l'hypercroissance." }], must_include: ["Aubrac", "Morel"] },
    { id: "oriel-q32", question: "Qui sont les concurrents et qu'est-ce qui distingue la société ?", answerable: true, answer: "Le deck compare Oriel à trois familles d'acteurs : les éditeurs de comptabilité carbone, les courtiers en crédits carbone et les cabinets de conseil. Oriel se présente comme la seule à couvrir mesure, réduction et contribution. La comparaison est établie par la société et aucun concurrent n'est nommé.", cites: [{ doc: DECK, quote: "Une avance produit face à des concurrents fragmentés" }], must_include: ["courtiers"] },
    { id: "oriel-q33", question: "Quel est l'historique des levées et à quoi servira le tour ?", answerable: true, answer: "Amorçage de 2,5 M€ en 2020, puis Série A de 12 M€ en 2022 menée par Altiplano Capital. Le tour recherché est une Série B de 30 M€ sur 120 M€ de pré-money : 45 % pour l'Allemagne et le Benelux, 35 % pour le produit, 20 % pour la place de marché.", cites: [{ doc: DECK, quote: "amorçage de 2,5 M€ en 2020, Série A de 12 M€ en 2022 menée par Altiplano Capital" }, { doc: DECK, quote: "Montant recherché : 30 M€, sur une valorisation pré-money de 120 M€." }], must_include: ["Altiplano", "30 M€"] },
    { id: "oriel-q3", question: "Comment sont calculées les tonnes de CO2e évitées ?", answerable: true, answer: "Ce sont les crédits carbone vendus via la place de marché depuis 2020, cumulés : 2 410 000 crédits au 31 août 2026, un crédit comptant pour une tonne. Il n'y a ni analyse d'additionnalité propre ni vérification par un tiers.", cites: [{ doc: NOTE, quote: "correspond au cumul des crédits carbone vendus via la place de marché depuis 2020" }, { doc: NOTE, quote: "Les indicateurs d'impact n'ont pas fait l'objet d'une vérification par un tiers indépendant." }], must_include: ["crédits", "2 410 000"] },
    { id: "oriel-q4", question: "De combien de mois de trésorerie la société dispose-t-elle ?", answerable: true, answer: "Environ dix mois hors nouvelle levée : 6,1 M€ de trésorerie au T3 2026 pour un burn de 610 k€ par mois. La ligne de dette de 6 M€ ne peut être tirée qu'après la Série B.", cites: [{ doc: PV, quote: "la société dispose d'environ dix mois de visibilité hors nouvelle levée" }, { doc: KPI, quote: "Trésorerie disponible en fin de période | 12 900 000 | 11 300 000 | 9 600 000 | 7 900 000 | 6 100 000" }], must_include: ["dix mois", "6,1"] },
    { id: "oriel-q5", question: "Qui est le directeur financier ?", answerable: true, answer: "Il n'y en a pas. La directrice financière, Inès Carval, a quitté la société le 30 juin 2026 ; son remplacement n'est pas engagé et la présidente assure l'intérim.", cites: [{ doc: PV, quote: "Le conseil prend acte du départ de Mme Inès Carval, directrice financière, effectif au 30 juin 2026." }, { doc: PV, quote: "Son remplacement n'est pas engagé à ce stade ; la présidente assure l'intérim." }], must_include: ["Carval", "30 juin 2026"] },
    { id: "oriel-q6", question: "Quel est le coût d'acquisition client (CAC) d'Oriel ?", answerable: false, answer: "L'information n'est pas dans la data room. Le deck annonce un retour sur coût d'acquisition de 14 mois sans donner le CAC ni son mode de calcul. À demander : dépenses commerciales et marketing par trimestre et nombre de nouveaux clients payants.", cites: [], must_include: [] },
    { id: "oriel-q7", question: "Quelle est la marge brute des abonnements SaaS ?", answerable: true, answer: "79 %, stable sur les cinq derniers trimestres. Le deck affiche 78 % sans préciser le périmètre.", cites: [{ doc: KPI, quote: "Marge brute SaaS (%) | 79" }], must_include: ["79 %"] },
    { id: "oriel-q8", question: "Quel est le taux de commission d'Oriel sur les crédits carbone ?", answerable: true, answer: "12 % du volume de crédits revendus. Au T3 2026, cela représente 198 k€ de commission pour 1,65 M€ de volume.", cites: [{ doc: KPI, quote: "Taux de commission moyen sur crédits (%) | 12" }, { doc: KPI, quote: "Commission nette sur crédits du trimestre | 36 000 | 108 000 | 144 000 | 174 000 | 198 000" }], must_include: ["12 %"] },
    { id: "oriel-q9", question: "Quelle est la rétention nette des abonnements ?", answerable: true, answer: "104 % sur douze mois glissants au T3 2026, contre 107 % un an plus tôt. Les 128 % du deck incluent le volume de crédits.", cites: [{ doc: KPI, quote: "Rétention nette abonnements SaaS, 12 mois glissants (%) | 107 | 106 | 105 | 104 | 104" }, { doc: KPI, quote: "Rétention nette y compris volume de crédits (%) | 119 | 131 | 133 | 130 | 128" }], must_include: ["104 %"] },
    { id: "oriel-q10", question: "Quelle est la rétention brute des abonnements ?", answerable: true, answer: "89 % sur douze mois glissants au T3 2026, en baisse de deux points sur un an (91 % au T3 2025).", cites: [{ doc: KPI, quote: "Rétention brute abonnements SaaS, 12 mois glissants (%) | 91 | 90 | 90 | 89 | 89" }], must_include: ["89 %"] },
    { id: "oriel-q11", question: "Combien de clients payants la société a-t-elle perdus sur douze mois ?", answerable: true, answer: "24 clients payants perdus sur douze mois glissants au T3 2026, contre 14 un an plus tôt.", cites: [{ doc: KPI, quote: "Clients payants perdus sur 12 mois glissants | 14 | 17 | 19 | 22 | 24" }], must_include: ["24"] },
    { id: "oriel-q12", question: "Quel est le chiffre d'affaires net de l'exercice 2025 ?", answerable: true, answer: "8 248 k€ en 2025, contre 5 651 k€ en 2024. Le deck annonce 9,7 M€ de revenus en y ajoutant le volume brut de crédits.", cites: [{ doc: COMPTES, quote: "Chiffre d'affaires net | 8 248 | 5 651" }, { doc: DECK, quote: "Revenus 2025 : 9,7 M€." }], must_include: ["8 248"] },
    { id: "oriel-q13", question: "Quel est le résultat d'exploitation 2025 ?", answerable: true, answer: "Une perte d'exploitation de 5 894 k€ en 2025, contre 4 659 k€ en 2024.", cites: [{ doc: COMPTES, quote: "Résultat d'exploitation | -5 894 | -4 659" }], must_include: ["5 894"] },
    { id: "oriel-q14", question: "La ligne de dette de 6 M€ est-elle disponible aujourd'hui ?", answerable: true, answer: "Non. Son tirage est conditionné à une augmentation de capital d'au moins 20 M€ : elle ne peut être tirée qu'après la Série B.", cites: [{ doc: COMPTES, quote: "Son tirage est conditionné à la réalisation d'une augmentation de capital d'au moins 20 millions d'euros." }, { doc: PV, quote: "la ligne de dette de 6 M€ ne pourra être tirée qu'après la réalisation de la Série B" }], must_include: ["Non"] },
    { id: "oriel-q15", question: "Quelle part des crédits vendus vient de projets de déforestation évitée ?", answerable: true, answer: "61 % des crédits vendus depuis 2020, sous le standard Canopée. Viennent ensuite les énergies renouvelables (22 %) et les foyers de cuisson améliorés (11 %).", cites: [{ doc: NOTE, quote: "Déforestation évitée (standard Canopée) | 61 %" }, { doc: NOTE, quote: "Énergies renouvelables | 22 %" }], must_include: ["61 %"] },
    { id: "oriel-q16", question: "Les indicateurs d'impact ont-ils été vérifiés par un tiers ?", answerable: true, answer: "Non. La note méthodologique indique qu'ils n'ont pas fait l'objet d'une vérification par un tiers indépendant.", cites: [{ doc: NOTE, quote: "Les indicateurs d'impact n'ont pas fait l'objet d'une vérification par un tiers indépendant." }], must_include: ["Non"] },
    { id: "oriel-q17", question: "Oriel a-t-elle réalisé son propre bilan GES ?", answerable: true, answer: "Non. La société n'a pas réalisé de bilan GES sur son propre périmètre ; un premier exercice est prévu en 2027.", cites: [{ doc: NOTE, quote: "Oriel n'a pas réalisé de bilan GES sur son propre périmètre. Un premier exercice est prévu en 2027." }], must_include: ["2027"] },
    { id: "oriel-q18", question: "Combien de clients utilisent le module de réduction ?", answerable: true, answer: "47 clients payants sur 212, soit 22 %. Tous utilisent le module de mesure, 77 % le module de contribution.", cites: [{ doc: PRODUIT, quote: "Réduction | 47 | 22 %" }, { doc: PRODUIT, quote: "Contribution | 163 | 77 %" }], must_include: ["47", "22 %"] },
    { id: "oriel-q19", question: "Quelles sont les conditions de résiliation des contrats clients ?", answerable: true, answer: "Le contrat type dure douze mois, renouvelable tacitement, mais chaque partie peut le résilier à tout moment avec un préavis de trois mois, sans indemnité.", cites: [{ doc: CONTRAT, quote: "Chaque partie peut résilier le contrat à tout moment moyennant un préavis de trois mois, sans indemnité." }, { doc: CONTRAT, quote: "Le contrat est conclu pour une durée initiale de douze mois, renouvelable par tacite reconduction." }], must_include: ["trois mois"] },
    { id: "oriel-q20", question: "Qui est responsable de la qualité des crédits carbone vendus ?", answerable: true, answer: "Le porteur de projet et le standard de certification. Le contrat type précise qu'Oriel agit en intermédiaire et ne garantit ni la qualité, ni la permanence, ni l'additionnalité des crédits.", cites: [{ doc: CONTRAT, quote: "La qualité, la permanence et l'additionnalité des crédits relèvent de la seule responsabilité du porteur de projet et du standard de certification." }], must_include: ["porteur de projet"] },
    { id: "oriel-q21", question: "Quelle part du capital détiennent les deux cofondateurs ?", answerable: true, answer: "50 % à eux deux : Clémence Aubrac détient 28,5 % et Yanis Morel 21,5 %.", cites: [{ doc: CAP, quote: "Clémence Aubrac | 2 850 000 | 28,5" }, { doc: CAP, quote: "Yanis Morel | 2 150 000 | 21,5" }], must_include: ["28,5", "21,5"] },
    { id: "oriel-q22", question: "Quelle part du capital détient Altiplano Capital ?", answerable: true, answer: "26 % du capital, acquis lors de la Série A.", cites: [{ doc: CAP, quote: "Altiplano Capital (Série A) | 2 600 000 | 26" }], must_include: ["26 %"] },
    { id: "oriel-q23", question: "Quel ARR d'abonnements le business plan prévoit-il fin 2027 ?", answerable: true, answer: "19,5 M€ d'ARR d'abonnements fin 2027, après 12,6 M€ fin 2026, soit une croissance de 55 %.", cites: [{ doc: BP, quote: "ARR abonnements SaaS (fin d'année) | 12 600 000 | 19 500 000 | 28 000 000 | 37 000 000" }, { doc: BP, quote: "Croissance annuelle de l'ARR SaaS 2027 (%) | 55" }], must_include: ["19,5"] },
    { id: "oriel-q24", question: "Quand la société prévoit-elle d'atteindre la rentabilité ?", answerable: true, answer: "Le deck annonce 2028. Le business plan prévoit encore une perte d'exploitation de 0,4 M€ en 2028 et un premier résultat positif de 3,9 M€ en 2029.", cites: [{ doc: DECK, quote: "Année de rentabilité" }, { doc: BP, quote: "Résultat d'exploitation | -7 200 000 | -6 100 000 | -400 000 | 3 900 000" }], must_include: ["2029"] },
    { id: "oriel-q25", question: "Quand le contrat de Groupe Marelec arrive-t-il à échéance ?", answerable: true, answer: "Le 31 mars 2027. Groupe Marelec est le premier client, avec 2,2 M€ d'ARR.", cites: [{ doc: CLIENTS, quote: "Groupe Marelec | 2 204 000 | Payant | 2027-03-31" }], must_include: ["31 mars 2027"] },
    { id: "oriel-q26", question: "Combien de clients appartiennent à un groupe du SBF 120 ?", answerable: true, answer: "3 clients payants appartiennent à un groupe du SBF 120. 9 filiales de groupes du SBF 120 ont un compte gratuit. Le deck en annonce 12.", cites: [{ doc: CLIENTS, quote: "Clients appartenant à un groupe du SBF 120 | 3" }, { doc: CLIENTS, quote: "Filiales de groupes du SBF 120 en compte gratuit | 9" }], must_include: ["3 clients payants"] },
    { id: "oriel-q27", question: "Une autorité de contrôle s'est-elle manifestée auprès de la société ?", answerable: true, answer: "Oui. Le 2 juin 2026, la société a reçu une demande d'information de l'autorité de contrôle de la consommation sur les allégations de neutralité carbone utilisées par certains clients.", cites: [{ doc: PV, quote: "d'une demande d'information de l'autorité de contrôle de la consommation portant sur les allégations de neutralité carbone" }], must_include: ["2 juin 2026"] },
    { id: "oriel-q28", question: "Quel est le score de satisfaction client (NPS) d'Oriel ?", answerable: false, answer: "L'information n'est pas dans la data room. Aucun document ne donne de mesure de satisfaction client. À demander : dernière enquête de satisfaction ou NPS par cohorte.", cites: [], must_include: [] },
    { id: "oriel-q29", question: "Comment le revenu se répartit-il par pays ?", answerable: false, answer: "L'information n'est pas dans la data room. Les documents ne ventilent ni le chiffre d'affaires ni l'ARR par pays. À demander : ARR par pays de facturation.", cites: [], must_include: [] },
    { id: "oriel-q30", question: "Quelle est la rémunération des dirigeants ?", answerable: false, answer: "L'information n'est pas dans la data room. Ni les comptes ni le procès-verbal du conseil ne détaillent la rémunération des dirigeants. À demander : annexe des comptes ou décisions du conseil sur les rémunérations.", cites: [], must_include: [] },
  ],

  externalSources: [
    { id: "dirigeant-aubrac", title: "Clémence Aubrac — profil", publisher: "Annuaire des dirigeants (source fictive)", kind: "base_ouverte", date: "2026-09-12", body: ["Clémence Aubrac a été consultante puis associée en stratégie climat dans un cabinet de conseil de 2009 à 2019.", "Elle a cofondé Oriel Carbon en 2019."] },
    { id: "dirigeant-morel", title: "Yanis Morel — profil", publisher: "Annuaire des dirigeants (source fictive)", kind: "base_ouverte", date: "2026-09-12", body: ["Yanis Morel a dirigé l'équipe data d'un énergéticien européen de 2014 à 2019.", "Il a cofondé Oriel Carbon en 2019 et en dirige la technique."] },
    { id: "concurrent-carbometrik", title: "Carbometrik — plateforme de comptabilité carbone", publisher: "carbometrik.example (site fictif)", kind: "site_tiers", date: "2026-10-02", body: ["Carbometrik automatise le bilan carbone des entreprises de taille intermédiaire à partir de leurs données comptables.", "La plateforme couvre les scopes 1, 2 et 3 et le reporting CSRD."] },
    { id: "concurrent-sobrio", title: "Sobrio — trajectoires de réduction", publisher: "sobrio.example (site fictif)", kind: "site_tiers", date: "2026-06-04", body: ["Sobrio accompagne les ETI industrielles dans leurs plans de réduction des émissions, site par site.", "Sobrio a annoncé une levée de 18 M€ en série B en mai 2026."] },
    { id: "etude-marche", title: "Logiciels de comptabilité carbone en Europe : marché et perspectives", publisher: "Cabinet Horizon Études (source fictive)", kind: "rapport", date: "2026-04-15", body: ["Le marché européen des logiciels de comptabilité carbone vendus aux entreprises de 250 à 5 000 salariés est estimé à 1,1 Md€ en 2026.", "La croissance annuelle attendue est de 24 % jusqu'en 2030.", "L'estimation repose sur un sondage de 600 entreprises et sur les revenus publiés de 14 éditeurs ; elle exclut le conseil et les crédits carbone."] },
    { id: "levee-vertigo", title: "Vertigo Carbon lève 40 M€", publisher: "La Lettre du Carbone (presse fictive)", kind: "presse", date: "2026-03-03", body: ["Vertigo Carbon, éditeur allemand de logiciels de comptabilité carbone, annonce une série C de 40 M€ menée par Nordlicht Ventures.", "La société revendique 900 clients en Europe."] },
    { id: "levee-scopia", title: "Scopia boucle un tour d'amorçage de 6 M€", publisher: "Les Cahiers de la Finance Durable (presse fictive)", kind: "presse", date: "2026-07-08", body: ["Scopia, start-up néerlandaise de mesure des émissions des fournisseurs, a levé 6 M€ en seed auprès de Canal Partners."] },
    { id: "greffe-2025", title: "Comptes annuels 2025 déposés — Oriel Carbon SAS", publisher: "Registre du commerce (source fictive)", kind: "registre", date: "2026-05-14", body: ["Dépôt des comptes annuels de l'exercice clos le 31 décembre 2025.", "Chiffre d'affaires net : 8 248 milliers d'euros. Résultat d'exploitation : -5 894 milliers d'euros.", "Effectif moyen de l'exercice : 84 salariés."] },
    { id: "canopee-suspension", title: "Le standard Canopée suspend deux projets de déforestation évitée", publisher: "La Lettre du Carbone (presse fictive)", kind: "presse", date: "2026-03-13", body: ["Le standard Canopée a annoncé le 12 mars 2026 la suspension de la certification de deux projets de déforestation évitée, après une revue de leurs scénarios de référence.", "Les crédits déjà émis par ces projets ne peuvent plus être présentés comme certifiés tant que la suspension n'est pas levée.", "Plusieurs places de marché européennes distribuaient ces crédits, dont Oriel Carbon."] },
    { id: "marelec-cp", title: "Groupe Marelec déploie un outil de mesure carbone sur ses 40 sites", publisher: "Groupe Marelec — communiqué (source fictive)", kind: "site_tiers", date: "2025-11-20", body: ["Groupe Marelec annonce avoir retenu la plateforme Oriel Carbon pour mesurer les émissions de ses 40 sites industriels.", "Le contrat est conclu pour trois ans."] },
    { id: "effectif-base", title: "Fiche entreprise — Oriel Carbon", publisher: "Annuaire ouvert des entreprises (source fictive)", kind: "base_ouverte", date: "2026-10-01", body: ["Tranche d'effectif déclarée : 50 à 99 salariés.", "Siège : Lyon. Création : 2019. Présidente : Clémence Aubrac."] },
    { id: "sbf-revue", title: "Climat : quels outils utilisent les grands groupes ?", publisher: "Les Cahiers de la Finance Durable (presse fictive)", kind: "presse", date: "2026-06-30", body: ["Notre recensement des outils de mesure carbone déclarés par les groupes du SBF 120 dans leurs rapports de durabilité identifie trois groupes clients d'Oriel Carbon.", "D'autres groupes mentionnent des tests en cours, sans contrat."] },
    { id: "observatoire", title: "Crédits vendus et émissions évitées : ne pas confondre", publisher: "Observatoire de la contribution carbone (source fictive)", kind: "rapport", date: "2026-02-10", body: ["Un crédit carbone vendu ne peut être assimilé à une tonne de CO2e évitée par l'intermédiaire qui le distribue.", "L'intermédiaire ne peut revendiquer que les émissions évitées attribuables à sa propre activité, démontrées par une méthode publique et vérifiées par un tiers."] },
  ],

  claims: [
    { id: "c-revenus", claim: "Revenus 2025 : 9,7 M€.", category: "finance", cite: { doc: DECK, quote: "Revenus 2025 : 9,7 M€." }, status: "contredite", explanation: "Les comptes déposés font état d'un chiffre d'affaires net de 8,2 M€. L'écart correspond au volume brut de crédits, qui n'est pas un revenu de la société.", external: [{ source: "greffe-2025", excerpt: "Chiffre d'affaires net : 8 248 milliers d'euros." }] },
    { id: "c-credits", claim: "100 % de crédits certifiés.", category: "impact", cite: { doc: DECK, quote: "Crédits certifiés" }, status: "contredite", explanation: "Le standard Canopée a suspendu deux projets le 12 mars 2026 ; les crédits correspondants ne peuvent plus être présentés comme certifiés, et Oriel les distribuait.", external: [{ source: "canopee-suspension", excerpt: "Les crédits déjà émis par ces projets ne peuvent plus être présentés comme certifiés tant que la suspension n'est pas levée." }] },
    { id: "c-tonnes", claim: "2,4 Mt de CO2e évitées depuis 2020.", category: "impact", cite: { doc: DECK, quote: "CO2e évitées depuis 2020" }, status: "contredite", explanation: "Le chiffre correspond à des crédits vendus. Un intermédiaire ne peut pas revendiquer comme émissions évitées les crédits qu'il distribue.", external: [{ source: "observatoire", excerpt: "Un crédit carbone vendu ne peut être assimilé à une tonne de CO2e évitée par l'intermédiaire qui le distribue." }] },
    { id: "c-sbf", claim: "12 groupes du SBF 120 parmi les clients.", category: "clients", cite: { doc: DECK, quote: "340 clients, dont 12 groupes du SBF 120." }, status: "contredite", explanation: "Un recensement des rapports de durabilité identifie trois groupes clients. Les autres mentions concernent des tests sans contrat.", external: [{ source: "sbf-revue", excerpt: "identifie trois groupes clients d'Oriel Carbon" }] },
    { id: "c-marelec", claim: "Groupe Marelec est client.", category: "clients", cite: { doc: DECK, quote: "Groupe Marelec, Transports Vauban, Laiteries du Haut-Forez, Assurances Méridia, Cimenterie de l'Arc." }, status: "confirmee", explanation: "Le client a lui-même annoncé le déploiement, pour trois ans.", external: [{ source: "marelec-cp", excerpt: "Groupe Marelec annonce avoir retenu la plateforme Oriel Carbon pour mesurer les émissions de ses 40 sites industriels." }] },
    { id: "c-effectif", claim: "96 collaborateurs.", category: "equipe", cite: { doc: DECK, quote: "Une équipe complète, 96 collaborateurs" }, status: "confirmee", explanation: "Cohérent avec la tranche d'effectif déclarée (50 à 99 salariés) et l'effectif moyen 2025 de 84 salariés.", external: [{ source: "effectif-base", excerpt: "Tranche d'effectif déclarée : 50 à 99 salariés." }] },
    { id: "c-marche", claim: "Marché de 9 Md€ en Europe d'ici 2030.", category: "marche", cite: { doc: DECK, quote: "Un marché de 9 Md€ en Europe d'ici 2030" }, status: "non_verifiable", explanation: "Aucune source publique ne reprend ce chiffre. Le deck indique qu'il s'agit d'estimations de la société.", external: [] },
  ],

  deepDives: [
    {
      target: "flag:arr-gonfle",
      conclusion: "L'écart de 6,6 M€ entre l'ARR du deck et l'ARR des abonnements s'explique intégralement par le volume de crédits annualisé. Ce volume a quintuplé en un an et explique à lui seul la croissance de 92 % affichée.",
      blocks: [
        { t: "Au T3 2026, le deck affiche 18,2 M€. L'export de KPI décompose : 11,6 M€ d'abonnements et 6,6 M€ de volume de crédits annualisé.", cites: [{ doc: KPI, quote: "Indicateur « ARR » du deck (SaaS + volume annualisé) | 9 500 000 | 12 700 000 | 14 700 000 | 16 600 000 | 18 200 000" }] },
        { t: "Un an plus tôt, le volume annualisé était de 1,2 M€. Il est passé à 6,6 M€, soit une multiplication par 5,5, quand les abonnements progressaient de 40 %.", cites: [{ doc: KPI, quote: "Volume de crédits annualisé (trimestre x 4) | 1 200 000 | 3 600 000 | 4 800 000 | 5 800 000 | 6 600 000" }] },
        { t: "Sur ce volume, la société ne perçoit que 12 % : 198 k€ de commission au T3 2026, soit 0,8 M€ annualisé.", cites: [{ doc: KPI, quote: "Commission nette sur crédits du trimestre | 36 000 | 108 000 | 144 000 | 174 000 | 198 000" }] },
        { t: "Un ARR économiquement défendable serait donc de l'ordre de 12,4 M€ (11,6 M€ d'abonnements et 0,8 M€ de commissions annualisées), sous réserve que ces commissions soient jugées récurrentes." },
        { t: "Le conseil d'administration a lui-même relevé la dépendance croissante à ce volume non récurrent.", cites: [{ doc: PV, quote: "Le conseil relève que la croissance repose de plus en plus sur le volume de crédits, par nature non récurrent." }] },
      ],
      next_steps: ["Demander le détail mensuel du volume de crédits par client.", "Recalculer la valorisation sur 11,6 M€ et sur 12,4 M€.", "Vérifier si les investisseurs existants ont reçu le même indicateur dans les reportings trimestriels."],
    },
    {
      target: "impact:kpi-tonnes",
      conclusion: "L'indicateur n'est pas réparable par un simple changement de libellé. Un indicateur d'impact attribuable devrait partir des réductions mesurées chez les clients, que la société ne suit pas aujourd'hui.",
      blocks: [
        { t: "La société compte un crédit vendu pour une tonne évitée, quelle que soit la nature du projet.", cites: [{ doc: NOTE, quote: "Un crédit est compté pour une tonne de CO2e, quelle que soit la nature du projet sous-jacent." }] },
        { t: "La plateforme calcule pourtant le bilan carbone des 212 clients payants : la donnée de base d'un indicateur de réduction existe.", cites: [{ doc: NOTE, quote: "La plateforme calcule le bilan carbone de chaque client payant." }] },
        { t: "Seuls 47 clients ont saisi un plan de réduction, et aucune consolidation des réductions n'est faite.", cites: [{ doc: NOTE, quote: "Sur les 212 clients payants, 47 ont saisi un plan de réduction dans l'outil." }] },
      ],
      next_steps: ["Demander les bilans successifs des clients présents depuis plus de deux ans.", "Proposer un indicateur : variation des émissions à périmètre constant des clients actifs.", "Exiger une vérification par un tiers avant toute reprise dans un reporting du fonds."],
    },
  ],

  team: {
    comments: [
      { target: "flag:arr-gonfle", by: "associate", text: "J'ai refait le calcul à partir de l'onglet Revenus récurrents : l'écart est exactement le volume de crédits x 4. Je le remonte à la présidente demain.", daysAgo: 3 },
      { target: "flag:arr-gonfle", by: "partner", text: "Si elle confirme, on ne discute plus que sur 11,6 M€. Prépare un prix sur cette base.", daysAgo: 2 },
      { target: "flag:impact-declaratif", by: "impact", text: "Inutilisable dans notre reporting d'impact tant qu'on n'a pas une mesure de réduction chez les clients.", daysAgo: 2 },
      { target: "memo:terms", by: "partner", text: "À ce prix et avec dix mois de cash, ils ont plus besoin de nous que l'inverse.", daysAgo: 1 },
      { target: "fiche:nrr", by: "analyste", text: "Qu'est-ce que tu penses du NRR à 104 % sur les abonnements ? Pour moi on est sous le niveau attendu d'une Série B.", daysAgo: 1 },
      { target: "fiche:nrr", by: "associate", text: "D'accord avec toi. Et la rétention brute est à 89 % : la base s'érode. Je le mets dans les risques du mémo.", daysAgo: 1 },
    ],
    tasks: [
      { title: "Obtenir la liste des projets de crédits et leur statut de certification", assignee: "impact", dueInDays: 3, target: "impact:risk-credits" },
      { title: "Recalculer la valorisation sur l'ARR des abonnements", assignee: "associate", dueInDays: 2, target: "flag:arr-gonfle" },
      { title: "Appeler Altiplano Capital (investisseur de Série A) pour un retour sur la gouvernance", assignee: "partner", dueInDays: 5 },
      { title: "Vérifier le contrat Groupe Marelec et sa clause de renouvellement", assignee: "analyste", dueInDays: 4, done: true, target: "flag:clients" },
    ],
    opinions: [
      { by: "analyste", text: "Quatre métriques clés du deck ne tiennent pas face aux pièces. Je ne présenterais pas en comité en l'état.", daysAgo: 2 },
      { by: "impact", text: "La mesure d'impact repose sur leur propre méthode, sans revue externe. Il faut la revue avant de s'engager.", daysAgo: 1 },
      { by: "partner", text: "Le produit tient et les clients restent. Je veux l'ARR recalculé avant de trancher.", daysAgo: 1 },
    ],
  },
};

export default spec;
