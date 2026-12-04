/**
 * Fiches de dealflow d'exemple : sociétés fictives, sans document, réparties sur les étapes.
 * Elles donnent sa forme au tableau (colonnes, durées, équipe, rejets) à côté du dossier complet
 * du jeu d'exemple. Toute ressemblance avec une société existante est fortuite.
 * Les trois dernières sont des participations : leur fil (boards, nouvelles) est fictif, chaque
 * entrée dit d'où elle viendrait. Désactivables : WORMS_SEED_PIPELINE=0.
 */
type Role = "analyste" | "associate" | "partner" | "impact";
export type PipelineStub = {
  name: string; tagline: string; theme: string; city: string; country: string; round: string; amountMEUR: number;
  /** Ticket envisagé par le fonds dans le tour, en M€. */
  ticketMEUR?: number;
  origin: string; owner: Role;
  /** Étapes franchies, de la plus ancienne à l'actuelle : [étape, il y a n jours]. */
  path: [string, number][];
  staff?: Role[];
  reject?: { reason: string; by: Role };
  messages?: { by: Role; text: string; daysAgo: number }[];
  /** Participation : ticket, part détenue, et la vie de la société depuis (boards, nouvelles). */
  portfolio?: { ticketMEUR: number; ownershipPct: number; events: DemoEvent[] };
};

/** Une entrée du fil d'une société : `inDays` négatif pour le passé, positif pour un board à venir. */
export type DemoEvent = { kind: "board" | "financement" | "equipe" | "commercial" | "produit" | "reglementaire" | "presse" | "autre"; inDays: number; title: string; body?: string; place?: string; source?: string };

export const PIPELINE: PipelineStub[] = [
  { name: "Strata Twin", ticketMEUR: 6, tagline: "Jumeau numérique des bâtiments tertiaires : capteurs, modèle thermique et plan de rénovation chiffré.", theme: "construction", city: "Nantes", country: "France", round: "Série B", amountMEUR: 25, origin: "Email entrant", owner: "analyste", path: [["screening", 2]] },
  { name: "Nereus Labs", ticketMEUR: 5, tagline: "Capteurs acoustiques et modèles d'apprentissage qui localisent les fuites des réseaux d'eau, vendus en SaaS aux régies.", theme: "environnement", city: "Toulouse", country: "France", round: "Série B", amountMEUR: 18, origin: "Recommandation d'un fondateur", owner: "associate", path: [["screening", 1]] },
  { name: "Kelpwise", ticketMEUR: 4, tagline: "Films d'emballage alimentaire à base d'algues, compostables à domicile, produits sur lignes existantes.", theme: "industrie", city: "Brest", country: "France", round: "Série A", amountMEUR: 12, origin: "Email entrant", owner: "associate", path: [["screening", 3]] },
  { name: "Ampwell", ticketMEUR: 8, tagline: "Logiciel d'arbitrage qui pilote les batteries stationnaires sur les marchés de l'électricité.", theme: "environnement", city: "Paris", country: "France", round: "Série B", amountMEUR: 28, origin: "Banque d'affaires", owner: "associate", path: [["screening", 5]] },
  { name: "Facadeo", ticketMEUR: 5, tagline: "Façades isolantes préfabriquées, dessinées à partir d'un relevé laser du bâtiment existant.", theme: "construction", city: "Strasbourg", country: "France", round: "Série B", amountMEUR: 20, origin: "Co-investisseur", owner: "analyste", path: [["screening", 6]] },
  { name: "Soilsense", ticketMEUR: 3, tagline: "Sondes de sol connectées et modèle d'irrigation pour la viticulture et l'arboriculture.", theme: "agrifood", city: "Montpellier", country: "France", round: "Série A", amountMEUR: 9, origin: "Salon professionnel", owner: "associate", path: [["screening", 8]] },
  { name: "Carebridge", ticketMEUR: 6, tagline: "Télésurveillance à domicile des patients insuffisants cardiaques, remboursée par l'Assurance maladie.", theme: "sante", city: "Lyon", country: "France", round: "Série B", amountMEUR: 24, origin: "Recommandation d'un fondateur", owner: "partner", path: [["screening", 9]] },
  { name: "Hydrolytic", ticketMEUR: 10, tagline: "Électrolyseurs compacts qui produisent l'hydrogène sur le site industriel qui le consomme.", theme: "industrie", city: "Grenoble", country: "France", round: "Série C", amountMEUR: 50, origin: "Banque d'affaires", owner: "associate", path: [["screening", 12]] },
  { name: "Fleetzero", ticketMEUR: 5, tagline: "Logiciel de recharge des flottes d'utilitaires électriques : planning, puissance et facturation.", theme: "environnement", city: "Nantes", country: "France", round: "Série A", amountMEUR: 14, origin: "Email entrant", owner: "analyste", path: [["screening", 15]] },
  { name: "Mycelia Works", ticketMEUR: 4, tagline: "Panneaux isolants en mycélium cultivé sur coproduits agricoles, pour la construction et la rénovation.", theme: "construction", city: "Bordeaux", country: "France", round: "Série A", amountMEUR: 10, origin: "Email entrant", owner: "associate", path: [["screening", 20]] },
  { name: "Furrow AI", ticketMEUR: 6, tagline: "Recommandations d'azote parcelle par parcelle à partir d'images satellite, en API pour les coopératives.", theme: "agrifood", city: "Reims", country: "France", round: "Série B", amountMEUR: 20, origin: "Salon professionnel", owner: "analyste", path: [["screening", 15], ["phase1", 6]], staff: ["analyste", "associate"], messages: [{ by: "associate", text: "Call fondateur calé jeudi. Camille, tu prépares les trois questions sur la rétention ?", daysAgo: 5 }, { by: "analyste", text: "Oui. Je veux aussi comprendre qui paie l'API : la coopérative ou l'agriculteur.", daysAgo: 5 }] },
  { name: "Thermion", ticketMEUR: 10, tagline: "Logiciel de pilotage de pompes à chaleur industrielles qui récupèrent la chaleur fatale, facturé au MWh.", theme: "industrie", city: "Lille", country: "France", round: "Série C", amountMEUR: 40, origin: "Banque d'affaires", owner: "associate", path: [["screening", 19], ["phase1", 11]], staff: ["associate", "partner"] },
  { name: "Routeline Health", ticketMEUR: 7, tagline: "Planification des tournées de soins à domicile par optimisation sous contraintes, en SaaS.", theme: "sante", city: "Rennes", country: "France", round: "Série B", amountMEUR: 22, origin: "Co-investisseur", owner: "associate", path: [["screening", 41], ["phase1", 33], ["phase2", 16]], staff: ["analyste", "associate", "impact"], messages: [{ by: "impact", text: "La mesure d'impact repose sur les kilomètres évités calculés par leur propre moteur. Il me faut la méthode avant d'aller plus loin.", daysAgo: 9 }] },
  { name: "Cargoloop", tagline: "Application de location de vélos cargo entre particuliers.", theme: "environnement", city: "Bordeaux", country: "France", round: "Série A", amountMEUR: 8, origin: "Email entrant", owner: "analyste", path: [["screening", 14], ["passed", 12]], reject: { reason: "Hors thèse", by: "analyste" } },
  { name: "Rubblr", tagline: "Place de marché en ligne pour les granulats recyclés du BTP, avec traçabilité des lots.", theme: "construction", city: "Lyon", country: "France", round: "Série A", amountMEUR: 6, origin: "Email entrant", owner: "associate", path: [["screening", 31], ["phase1", 27], ["passed", 22]], reject: { reason: "Trop tôt", by: "associate" } },
  { name: "Gridsight", tagline: "Prévision de consommation électrique des sites industriels par apprentissage, en SaaS.", theme: "environnement", city: "Paris", country: "France", round: "Seed", amountMEUR: 2.5, origin: "Email entrant", owner: "associate", path: [["screening", 760], ["phase1", 748], ["passed", 735]], reject: { reason: "Trop tôt", by: "associate" } },
  { name: "Tidalis", tagline: "Hydroliennes fluviales modulaires pour l'alimentation des écluses et des ports intérieurs.", theme: "environnement", city: "Rouen", country: "France", round: "Série B", amountMEUR: 26, origin: "Banque d'affaires", owner: "partner", path: [["screening", 96], ["phase1", 88], ["phase2", 70], ["passed", 58]], reject: { reason: "Valorisation", by: "partner" }, staff: ["partner", "associate"] },
  { name: "Loomcycle", tagline: "Tri des textiles usagés par spectroscopie et vision par ordinateur, pour le recyclage fibre à fibre.", theme: "industrie", city: "Roubaix", country: "France", round: "Série B", amountMEUR: 22, origin: "Recommandation d'un fondateur", owner: "associate", path: [["screening", 310], ["phase1", 295], ["phase2", 270], ["dd", 248], ["portfolio", 230]], staff: ["associate", "partner", "impact"],
    portfolio: { ticketMEUR: 8, ownershipPct: 14, events: [
      { kind: "board", inDays: 6, title: "Board du T4", place: "Roubaix, siège", body: "Budget 2027. Deuxième ligne de tri automatisée. Recrutement du directeur de l'ingénierie." },
      { kind: "financement", inDays: -12, title: "Prêt de 6 M€ accordé pour la deuxième ligne de tri", body: "Prêt sur sept ans, deux ans de différé. Il couvre la moitié de l'investissement prévu.", source: "Email de la présidente, Inès Duval" },
      { kind: "commercial", inDays: -26, title: "Contrat de trois ans avec un groupe de prêt-à-porter", body: "12 000 tonnes triées par an. Le client accède aux données de composition par lot via l'API.", source: "Compte rendu du point mensuel" },
      { kind: "equipe", inDays: -41, title: "Arrivée d'un directeur financier", body: "Ancien directeur financier d'un équipementier automobile. Il prend en charge la levée de dette.", source: "Email de la présidente, Inès Duval" },
      { kind: "board", inDays: -84, title: "Board du T3", place: "Visioconférence", body: "Plan de financement de la deuxième ligne validé. Point de vigilance sur la précision du modèle de reconnaissance des fibres, à 94 %." },
    ] } },
  { name: "Heliogrid", tagline: "Plateforme d'autoconsommation collective : comptage, répartition et facturation du solaire en toiture des bailleurs sociaux.", theme: "environnement", city: "Marseille", country: "France", round: "Série B", amountMEUR: 30, origin: "Co-investisseur", owner: "partner", path: [["screening", 380], ["phase1", 365], ["phase2", 340], ["dd", 312], ["portfolio", 300]], staff: ["partner", "associate"],
    portfolio: { ticketMEUR: 10, ownershipPct: 18, events: [
      { kind: "board", inDays: 19, title: "Board du T4", place: "Paris, bureaux du fonds", body: "Raccordements en retard. Ouverture de l'API aux éditeurs de logiciels de gestion locative. Renouvellement du mandat du président." },
      { kind: "reglementaire", inDays: -8, title: "Nouvel arrêté tarifaire pour l'autoconsommation collective", body: "Le tarif de rachat du surplus baisse de 9 % au 1er janvier. Effet estimé par la société : -2 % de marge brute.", source: "Note de la direction financière" },
      { kind: "commercial", inDays: -20, title: "1 400 logements sur la plateforme au T3, pour 1 800 prévus", body: "Retard de raccordement chez le gestionnaire de réseau sur deux départements.", source: "Email du directeur général, Karim Benali" },
      { kind: "presse", inDays: -33, title: "Portrait dans la presse régionale", body: "Article consacré au programme mené avec un bailleur des Bouches-du-Rhône.", source: "Quotidien régional (presse fictive)" },
      { kind: "board", inDays: -71, title: "Board du T3", place: "Marseille, siège", body: "Feuille de route produit 2027 approuvée : prévision de production par apprentissage." },
    ] } },
  { name: "Voltfleet", tagline: "Groupe motopropulseur électrique et logiciel de flotte pour convertir les autocars régionaux.", theme: "industrie", city: "Clermont-Ferrand", country: "France", round: "Série C", amountMEUR: 45, origin: "Banque d'affaires", owner: "associate", path: [["screening", 240], ["phase1", 226], ["phase2", 200], ["dd", 172], ["portfolio", 160]], staff: ["associate", "analyste"],
    portfolio: { ticketMEUR: 12, ownershipPct: 11, events: [
      { kind: "board", inDays: 41, title: "Board du T4", place: "Clermont-Ferrand, usine", body: "Visite de la ligne d'assemblage. Plan de production 2027." },
      { kind: "commercial", inDays: -5, title: "Appel d'offres régional remporté : 60 autocars", body: "Livraisons échelonnées sur 2027 et 2028.", source: "Email du directeur général, Paul Mercier" },
      { kind: "produit", inDays: -18, title: "Kit homologué pour un deuxième modèle d'autocar", body: "Le logiciel de flotte est livré avec chaque kit ; 40 % des clients ont pris l'option de maintenance prédictive.", source: "Compte rendu du point mensuel" },
      { kind: "board", inDays: -48, title: "Board du T3", place: "Visioconférence", body: "Remplacement du directeur commercial. Recrutement confié à un cabinet." },
      { kind: "equipe", inDays: -52, title: "Départ du directeur commercial", source: "Email du directeur général, Paul Mercier" },
    ] } },
];
