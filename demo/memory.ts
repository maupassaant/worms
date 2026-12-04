/**
 * Mémoire d'exemple : les personnes des sociétés fictives, qui les connaît dans l'équipe, et ce
 * que le fonds a retenu des sociétés refusées (condition pour revoir, relance). Toute ressemblance
 * avec une personne existante est fortuite.
 */
type Role = "analyste" | "associate" | "partner" | "impact";

export type MemoryPersonSeed = { company: string; name: string; role: string; founder?: boolean; email?: string; known?: { by: Role; how: string }[]; tags?: string[] };
export type MemoryCompanySeed = { company: string; tags?: string[]; revisit?: { condition: string; by: Role }; followUpInDays?: number; notes?: { by: Role; text: string; daysAgo: number }[] };

export const PEOPLE: MemoryPersonSeed[] = [
  { company: "Oriel Carbon", name: "Clémence Aubrac", role: "Présidente", founder: true, email: "clemence@oriel.example", known: [{ by: "partner", how: "Rencontrée au comité climat d'un client, 2023" }] },
  // Yanis Morel a déjà présenté Gridsight au fonds : la mémoire le retrouve dans l'analyse d'Oriel.
  { company: "Oriel Carbon", name: "Yanis Morel", role: "Directeur technique", founder: true, email: "yanis@oriel.example", tags: ["Déjà vu"] },
  { company: "Gridsight", name: "Yanis Morel", role: "Directeur technique", founder: true },
  { company: "Gridsight", name: "Inès Barthe", role: "Présidente", founder: true },
  { company: "Strata Twin", name: "Hugo Lefranc", role: "Président", founder: true },
  { company: "Nereus Labs", name: "Maëlle Garnier", role: "Présidente", founder: true, known: [{ by: "associate", how: "Recommandée par la fondatrice de Heliogrid" }] },
  { company: "Kelpwise", name: "Erwan Quéré", role: "Président", founder: true },
  { company: "Ampwell", name: "Sofiane Kaci", role: "Président", founder: true },
  { company: "Facadeo", name: "Laure Engel", role: "Présidente", founder: true },
  { company: "Soilsense", name: "Bastien Roux", role: "Président", founder: true },
  { company: "Carebridge", name: "Dr Anne Vidal", role: "Présidente", founder: true, known: [{ by: "partner", how: "Ancienne administratrice d'une participation" }] },
  { company: "Hydrolytic", name: "Marc Delorme", role: "Président", founder: true },
  { company: "Fleetzero", name: "Julie Caron", role: "Présidente", founder: true },
  { company: "Mycelia Works", name: "Théo Marchal", role: "Président", founder: true },
  { company: "Furrow AI", name: "Romain Petit", role: "Président", founder: true, email: "romain@furrow-ai.example" },
  { company: "Furrow AI", name: "Nadia Ferhat", role: "Directrice technique", founder: true },
  { company: "Thermion", name: "Paul Verdier", role: "Président", founder: true, known: [{ by: "associate", how: "Camarade d'école" }] },
  { company: "Routeline Health", name: "Claire Moulin", role: "Présidente", founder: true },
  { company: "Cargoloop", name: "Antoine Blanc", role: "Président", founder: true },
  { company: "Rubblr", name: "Léna Boyer", role: "Présidente", founder: true, email: "lena@rubblr.example" },
  { company: "Tidalis", name: "Gaël Le Bihan", role: "Président", founder: true },
  { company: "Loomcycle", name: "Sarah Dumont", role: "Présidente", founder: true, known: [{ by: "associate", how: "Administratrice pour le fonds" }] },
  // Une même personne au capital de deux participations : la constellation les relie.
  { company: "Loomcycle", name: "Olivier Garnier", role: "Administrateur indépendant" },
  { company: "Heliogrid", name: "Olivier Garnier", role: "Administrateur indépendant", known: [{ by: "partner", how: "Proposé par le fonds aux deux conseils" }] },
  { company: "Heliogrid", name: "Mathilde Royer", role: "Présidente", founder: true },
  { company: "Voltfleet", name: "Karim Haddad", role: "Président", founder: true },
];

export const COMPANIES: MemoryCompanySeed[] = [
  { company: "Rubblr", tags: ["À revoir"], revisit: { condition: "À revoir à 50 k€ de revenu mensuel", by: "associate" }, followUpInDays: 0, notes: [{ by: "associate", text: "Bon produit, marché réel. Revenu trop faible pour une Série A : 18 k€ par mois au moment du rejet.", daysAgo: 22 }] },
  { company: "Gridsight", tags: ["Équipe à suivre"], revisit: { condition: "À revoir à 1 M€ d'ARR", by: "associate" }, notes: [{ by: "associate", text: "Équipe technique solide, Yanis Morel en tête. Trop tôt pour nous.", daysAgo: 735 }] },
  { company: "Tidalis", revisit: { condition: "À revoir si le tour se fait sous 80 M€ de pré-money", by: "partner" }, followUpInDays: -4 },
  { company: "Cargoloop", tags: ["Hors thèse"] },
  { company: "Thermion", tags: ["Réseau"] },
];
