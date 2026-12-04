> **Archive, in French.** Written during the first build of Worms (November 2026) and kept as written. Current documentation is in English in [`docs/`](..).

# Benchmark fonctionnel — Worms

Relevé des fonctionnalités et des besoins utilisateurs servis par 14 outils, à partir de sources publiques. Aucun écran, agencement, texte marketing ni élément de marque n'est repris. Date du relevé : 2026-11-18.

## 1. Méthode et limites

### Ce qui a été fait

- Recherche web sur chaque outil (1 à 2 requêtes par outil, 25 au total), le 2026-11-18.
- Aucune connexion, aucun compte créé, aucun identifiant utilisé, aucun formulaire ni fichier soumis.
- Les connaissances du modèle (arrêtées à mi-2026) complètent le relevé là où la recherche ne renvoie rien ; chaque recours est signalé.

### Limite principale : aucune page n'a pu être chargée directement

L'environnement de travail bloque la résolution des domaines externes. Le chargement direct a échoué pour getcasian.com, getcasian.com/screening, f4.fund, v7labs.com, wokelo.ai et hebbia.com ; les autres sites n'ont pas été tentés après ces échecs. Le dépôt GitHub du Flybridge Memo Generator n'était pas accessible non plus (dépôt non autorisé dans la session).

Conséquence : tout ce qui est marqué « web » ci-dessous repose sur les résumés renvoyés par le moteur de recherche, pas sur une lecture directe des pages. Ces résumés proviennent pour l'essentiel des pages des éditeurs eux-mêmes. Les affirmations relevées sont donc des déclarations d'éditeur, non vérifiées de façon indépendante. Pour une lecture directe, les domaines concernés doivent être autorisés dans les paramètres réseau de la session.

### État par outil

| Outil | Accès | Source |
|---|---|---|
| Casian | Site et page d'essai inaccessibles. Une seule description trouvée : la fiche de l'éditeur sur f4.fund, lue via le résumé de recherche. Aucune couverture indépendante trouvée. | web (résumé de recherche) consulté le 2026-11-18 |
| V7 Go | Pages produit lues via résumés de recherche. | web consulté le 2026-11-18 ; connaissances du modèle pour l'interface tabulaire |
| Wokelo | Fiches comparatives tierces (TrustRadius, CB Insights) et blog éditeur via résumés. | web consulté le 2026-11-18 ; connaissances du modèle pour les citations |
| Dili | Produit pivoté (voir ci-dessous). Colonne remplie d'après le produit de 2024. | web consulté le 2026-11-18 (TechCrunch 2024, annuaires) ; connaissances du modèle |
| Hebbia | Blog produit et comparatifs tiers via résumés. | web consulté le 2026-11-18 ; connaissances du modèle pour les sources externes |
| Flybridge Memo Generator | Article Flybridge et presse via résumés ; dépôt GitHub non lu. | web consulté le 2026-11-18 ; connaissances du modèle |
| Affinity | Communiqués, blog et centre d'aide via résumés. | web consulté le 2026-11-18 |
| Decile Hub | Pages Decile Group et affiliées via résumés. Aucune revue indépendante trouvée. | web consulté le 2026-11-18 |
| Harmonic | Pages éditeur, étude de cas, comparatifs concurrents via résumés. | web consulté le 2026-11-18 |
| Novata | Communiqués (2022-2023) et presse spécialisée via résumés. Rien trouvé sur la taxonomie UE. | web consulté le 2026-11-18 ; connaissances du modèle pour le carbone et l'EDCI |
| Atominvest | Une fiche tierce (Net Zero Compare) et un article éditeur. Portail de soumission et plans d'action ESG non confirmés par la recherche. | web consulté le 2026-11-18 ; connaissances du modèle pour le portail, le suivi de portefeuille et le reporting LP |
| Key ESG | Pages produit et centre d'aide via résumés. | web consulté le 2026-11-18 |
| Sweep | Pages produit et guides via résumés. | web consulté le 2026-11-18 ; connaissances du modèle pour le calcul PAI, la taxonomie et les plans d'action |
| Dasseti Harvest | Pages produit et communiqués via résumés. | web consulté le 2026-11-18 |

### Outils ayant changé de périmètre

- **Dili** : lancé en 2023 pour automatiser la due diligence d'investissement (comparaison d'un nouveau deal avec la base des deals déjà vus par le fonds, détection de signaux d'alerte dans la data room). Des articles de 2026 décrivent une société du même nom vendant un logiciel de conformité sociale pour chantiers de construction et d'énergie, avec une série A en juillet 2026. Une fiche (Caplight) renvoie vers un autre domaine : l'identité entre les deux sociétés reste à confirmer. Dans tous les cas, le produit de due diligence n'est plus documenté comme actif. Équivalents à examiner pour le besoin « comparables depuis l'historique de deals » : Hebbia (Projects), Affinity (Deal Assist sur les notes et fichiers du CRM), et, d'après les connaissances du modèle et sans vérification, Metal et Blueflame AI.
- **Dasseti** : fait désormais partie de Nasdaq eVestment ; le produit ESG a été relancé sous le nom Harvest après le rachat de Metric ESG.
- **Novata** : a racheté Atlas Metrics (plateforme européenne de reporting durabilité).

### Autres limites

- Dans le tableau, « non » signifie : aucune mention publique trouvée et fonctionnalité hors du périmètre déclaré de l'outil. Ce n'est pas une preuve d'absence.
- Le cadre SFDR est en cours de révision. Une source secondaire unique indique que la déclaration PAI au niveau de l'entité disparaîtrait dans la révision, le reporting PAI au niveau produit étant conservé. Non vérifié sur le texte officiel.
- Le brief mentionne des modules « 6.1 à 6.9 » ; seuls 6.1 à 6.8 et les bonus (market map, veille) ont été décrits. Les bonus sont traités ici comme le 6.9.
- Aucun prix n'a été relevé.

### Essai Casian

Non réalisé. Le site getcasian.com et sa page d'essai ne sont pas joignables depuis l'environnement
où Worms a été construit (filtrage réseau), et aucun contournement n'a été tenté. L'essai reste à
faire à la main, avec le deck d'exemple `demo/files/oriel/Oriel_Deck_Serie_B_2026-10.pdf`
(société fictive). Points à relever en priorité : présence ou non de critères ESG ou impact dans
la configuration de thèse ; forme des citations ; nature des sources publiques recoupées ;
existence de versions et d'un diff ; mécanique du vote. Point de comparaison utile : Worms relève
sur ce deck, avec sa data room, huit red flags dont six incohérences de chiffres ou d'impact.

## 2. Tableau fonctionnalité × outil

Légende : « oui » = fonctionnalité déclarée par l'éditeur ou documentée ; « partiel » = couverture limitée ou indirecte ; « non » = aucune mention trouvée et hors périmètre déclaré ; « ? » = inconnu. Dili* = produit de 2024, avant pivot.

| # | Fonctionnalité | Casian | V7 Go | Wokelo | Dili* | Hebbia | Flybridge MG | Affinity | Decile Hub | Harmonic | Novata | Atominvest | Key ESG | Sweep | Dasseti Harvest | Worms (cible) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Thèse d'investissement paramétrable | oui | partiel | ? | partiel | partiel | non | non | ? | partiel | non | non | non | non | non | oui |
| 2 | Screening de deck (score, red flags) | oui | oui | non | oui | partiel | partiel | non | partiel | non | non | non | non | non | non | oui |
| 3 | Extraction structurée à grande échelle | ? | oui | partiel | oui | oui | non | non | non | non | non | non | non | non | partiel | partiel |
| 4 | Grille questions × documents | ? | oui | non | ? | oui | non | non | non | non | non | non | non | non | non | non |
| 5 | Q&A documentaire avec citations au passage | partiel | oui | oui | oui | oui | ? | partiel | ? | non | non | non | non | non | partiel | oui |
| 6 | Recoupement avec sources externes | oui | partiel | oui | partiel | oui | partiel | partiel | partiel | partiel | non | non | non | non | partiel | oui |
| 7 | Génération de mémo de comité | oui | oui | oui | ? | oui | oui | partiel | oui | non | non | non | non | non | non | oui |
| 8 | Mode contradicteur | ? | non | non | non | non | non | non | oui | non | non | non | non | non | non | oui |
| 9 | Comparables / market map | ? | partiel | oui | partiel | partiel | partiel | partiel | partiel | partiel | non | non | non | non | non | partiel |
| 10 | Comparables depuis l'historique de deals du fonds | ? | ? | non | oui | partiel | non | partiel | ? | non | non | non | non | non | non | non |
| 11 | Analyse qui se met à jour / versions | oui | ? | ? | ? | partiel | non | non | non | non | non | non | non | non | non | oui |
| 12 | Collaboration : commentaires, tâches | oui | partiel | ? | ? | ? | non | oui | partiel | partiel | ? | partiel | partiel | ? | partiel | oui |
| 13 | Vote pré-comité | oui | non | non | non | non | non | non | ? | non | non | non | non | non | non | oui |
| 14 | CRM : enrichissement et pipeline | ? | partiel | non | non | non | non | oui | oui | partiel | non | partiel | non | non | non | non |
| 15 | Chemins d'introduction | ? | non | non | non | non | non | oui | ? | oui | non | non | non | non | non | non |
| 16 | Sourcing par signaux et alertes | non | non | ? | non | non | non | partiel | non | oui | non | non | non | non | non | partiel |
| 17 | Collecte ESG auprès du portefeuille (portail, demandes) | non | non | non | non | non | non | non | non | non | oui | oui | oui | oui | oui | partiel |
| 18 | Questionnaires ESG (SFDR, EDCI, DD ESG) | ? | non | non | non | non | non | non | non | non | oui | partiel | oui | oui | oui | oui |
| 19 | Calcul PAI (société et agrégation fonds) | non | non | non | non | non | non | non | non | non | oui | ? | oui | oui | partiel | partiel |
| 20 | Taxonomie UE / DNSH | ? | non | non | non | non | non | non | non | non | ? | ? | ? | partiel | ? | oui |
| 21 | Benchmark EDCI / pairs ESG | non | non | non | non | non | non | non | non | non | oui | non | oui | partiel | oui | non |
| 22 | Plans d'action ESG (objectifs, tâches) | non | non | non | non | non | non | non | non | non | ? | ? | oui | partiel | ? | non |
| 23 | Suivi carbone (scopes 1-3, émissions financées) | non | non | non | non | non | non | non | non | non | oui | partiel | oui | oui | partiel | non |
| 24 | Suivi de portefeuille : mapping de reportings hétérogènes, KPIs normalisés | ? | partiel | partiel | ? | partiel | non | non | partiel | non | partiel | oui | partiel | partiel | partiel | oui |
| 25 | Reporting LP | non | ? | non | non | non | non | non | oui | non | oui | oui | oui | partiel | oui | partiel |
| 26 | Piste d'audit / validation humaine historisée | partiel | oui | ? | ? | partiel | non | partiel | ? | non | partiel | partiel | partiel | partiel | partiel | oui |

### Éléments relevés à l'appui des cellules

- **Casian** (fiche éditeur sur f4.fund) : configuration avec la thèse et les critères du fonds ; screening de chaque dossier entrant ; vérification des affirmations des fondateurs sur sources publiques, chaque constat relié à sa source ; passage en data room, due diligence et rédaction du mémo ; analyse mise à jour à l'arrivée de nouveaux documents ; commentaires, attribution de tâches et vote ; essai de screening sur un deck sans compte ; hébergement à Paris, isolation par base, pas d'entraînement sur les données. Cible déclarée : équipes de capital-risque. Aucune mention ESG, SFDR ou impact dans cette description.
- **V7 Go** : extraction de données structurées depuis CIM, data rooms et états financiers (PDF, présentations, Excel) avec citation de la page et de l'emplacement source ; rapports de red flags et mémos de comité ; couverture annoncée « du tri de CIM au reporting trimestriel » ; journaux d'audit et contrôles d'accès ; connexion à des data rooms ou par API ; passage CIM → CRM.
- **Wokelo** : profils de sociétés, rapports de diligence, mémos, notes sectorielles, market maps, comparaison de pairs ; Q&A personnalisé ; choix des sources ; synthèse de data room ; intégration PitchBook annoncée.
- **Dili (2024)** : comparaison d'un nouveau deal avec la base structurée des deals passés du fonds ; analyse de chaque fichier de la data room à la recherche de signaux d'alerte.
- **Hebbia** : Matrix, grille documents × questions remplie par des agents en parallèle, chaque cellule citant le passage ; « Draft » pour un premier jet au gabarit du fonds ; plans enregistrés comme agents réutilisables ; « Projects » présenté comme un dossier analytique continu du premier tri au mémo de comité (disponibilité générale annoncée en mars 2026, non confirmée) ; journaux d'audit non documentés selon un comparatif tiers.
- **Flybridge Memo Generator** : open source ; transforme deck, business plan et notes d'appel en premier jet de mémo ; installation incluant CrewAI (architecture multi-agents) ; construit sur un modèle OpenAI selon la presse ; recherche web via Exa selon une source secondaire non confirmée.
- **Affinity** : capture automatique des e-mails, agendas et réunions ; score de force de relation et chemins d'introduction ; enrichissement depuis une quarantaine de sources ; Deal Assist (questions-réponses sur les notes et fichiers du CRM, aide au mémo) ; Notetaker ; Industry Insights (évolution du paysage concurrentiel des participations) ; API et serveur MCP.
- **Decile Hub** : CRM et pipeline ; agent de mémo qui ingère le deck et produit étude de marché, analyse concurrentielle, parcours de l'équipe et liste de diligence ; second agent qui argumente contre le deal ; suivi de portefeuille ; portail et reporting LP, appels de fonds.
- **Harmonic** : recherches enregistrées avec alertes (Slack, e-mail) ; agent Scout (brief en langage naturel, résultats et chemins d'introduction) ; signaux (départs de cadres, croissance des effectifs) ; synchronisation Affinity, Salesforce, HubSpot ; API et MCP.
- **Novata** : collecte de données alignée SFDR ; outil d'automatisation PAI (calcul, agrégation et reporting aux niveaux fonds et entité) ; accompagnement par des experts ; benchmarks (plus de 300 métriques).
- **Atominvest** : module ESG et impact d'une plateforme de gestion de fonds ; suivi de métriques ESG, modèles de reporting, automatisation de workflows, alertes, support d'audit ; pas de benchmark de pairs selon une fiche tierce ; empreinte carbone via un partenariat de 2025.
- **Key ESG** : plateforme gérant et plateforme société (les sociétés répondent aux demandes de données, suivi du statut de soumission, détection d'erreurs et de valeurs aberrantes à la saisie) ; tous les indicateurs PAI obligatoires et additionnels, calcul automatisé, sorties PDF et CSV ; benchmarks EDCI consultables et envoi à l'EDCI par API ; objectifs et plans d'action par société, visibles du gérant ; comptabilité carbone scopes 1 à 3 ; cadre Invest Europe.
- **Sweep** : enquêtes ESG portefeuille personnalisables ou issues de modèles SFDR et EDCI ; collecte pour soumission EDCI ; émissions financées (méthode PCAF, GHG Protocol) ; cartographie fonds, sociétés, actifs.
- **Dasseti Harvest** : questionnaires ESG alignés SFDR, PRI, PCAF, EDCI ; pré-remplissage et validation assistés par IA (assistant Sidekick) ; relances automatiques et signalement de risques ; benchmarks PAI via Clarity AI et partenariat EDCI ; couverture annoncée de la due diligence à la sortie.

### Cellules reposant sur les seules connaissances du modèle

V7 Go : lignes 1, 4, 6. Wokelo : citations (ligne 5). Dili : toute la colonne. Hebbia : lignes 6 et 10. Harmonic : ligne 9. Atominvest : lignes 14, 17, 24, 25. Novata : ligne 23 et volet EDCI de la ligne 21. Sweep : lignes 19, 20, 22, 26. Key ESG : ligne 26.

## 3. Besoin servi et décision pour Worms

| # | Fonctionnalité | Besoin utilisateur servi | Décision Worms | Raison |
|---|---|---|---|---|
| 1 | Thèse paramétrable | Appliquer les mêmes critères à tous les dossiers sans les ressaisir. | Faire mieux | Déjà en 6.1 ; ajouter l'éligibilité Article 9 comme critère de thèse, ce qu'aucune description publique d'outil de screening ne mentionne. |
| 2 | Screening de deck | Trier vite le flux entrant et justifier un refus. | Faire mieux | Déjà en 6.1 ; le score de fit doit inclure l'impact dès le premier tri, pour éviter d'instruire un dossier non éligible. |
| 3 | Extraction structurée à grande échelle | Obtenir les mêmes champs sur des centaines de documents. | Couvrir (a minima) | Ne pas reproduire un moteur d'extraction générique ; la grille de la ligne 4 suffit au volume d'une data room de série B à D. |
| 4 | Grille questions × documents | Comparer les réponses de tous les documents à une même liste de questions, d'un coup d'œil. | Couvrir | Absent du plan ; se construit sur le moteur du 6.4 (voir section 5). |
| 5 | Q&A avec citations au passage | Vérifier une réponse sans relire le document. | Couvrir | Déjà en 6.4 ; l'abstention explicite est un point que les sources publiques des autres outils ne documentent pas. |
| 6 | Recoupement avec sources externes | Détecter les affirmations du deck non corroborées. | Faire mieux | Déjà en 6.6 ; l'étendre aux affirmations d'impact (risque de greenwashing), non couvertes ailleurs. |
| 7 | Génération de mémo | Réduire le temps de rédaction et homogénéiser les mémos. | Faire mieux | Déjà en 6.3 ; un seul mémo avec volets financier et impact issus du même dossier de preuves. |
| 8 | Mode contradicteur | Tester la thèse avant le comité. | Couvrir | Déjà en 6.3 ; vu chez Decile Hub seulement ; l'appliquer aussi à la thèse d'impact. |
| 9 | Comparables / market map | Situer la société dans son marché et face à ses pairs. | Couvrir (a minima) | Bonus du plan ; Wokelo et Harmonic disposent de bases de données que Worms n'a pas, ne pas viser la parité. |
| 10 | Comparables depuis l'historique de deals | Réutiliser ce que le fonds a déjà appris sur des dossiers proches. | Ignorer (pour l'instant) | Demande un historique structuré que Worms constituera en fonctionnant ; à reprendre quand le volume de dossiers analysés le justifie. |
| 11 | Analyse vivante / versions | Ne pas refaire l'analyse à chaque nouveau document ; savoir ce qui a changé. | Faire mieux | Déjà en 6.7 ; Casian annonce la mise à jour, mais versions et diff ne sont documentés publiquement nulle part. |
| 12 | Collaboration | Répartir le travail et garder les échanges au contact de l'analyse. | Couvrir | Déjà en 6.8 ; standard chez Casian et Affinity. |
| 13 | Vote pré-comité | Recueillir les positions avant la séance. | Couvrir | Déjà en 6.8 ; vu chez Casian seulement. |
| 14 | CRM : enrichissement et pipeline | Tenir à jour le pipeline et les contacts. | Ignorer | Hors périmètre ; intégration ultérieure par l'API ou le serveur MCP d'Affinity. |
| 15 | Chemins d'introduction | Trouver qui peut introduire le fonds auprès d'une cible. | Ignorer | Dépend du graphe relationnel du CRM ; hors périmètre. |
| 16 | Sourcing par signaux et alertes | Repérer des sociétés avant qu'elles ne lèvent. | Ignorer (sourcing) / Couvrir (veille) | Pas de sourcing ; limiter les alertes aux participations et aux dossiers en cours (bonus veille, alertes du 6.5). |
| 17 | Collecte ESG auprès du portefeuille | Obtenir les données sans relances manuelles ni fichiers épars. | Couvrir (léger) | Fonction centrale des cinq outils ESG, absente du plan ; version légère proposée en section 5. |
| 18 | Questionnaires ESG | Poser des questions standardisées et comparables. | Couvrir | Déjà en 6.2 (questionnaire exportable) ; aligner les libellés sur SFDR, EDCI et Invest Europe pour rester compatible avec les outils des LP. |
| 19 | Calcul PAI | Produire les indicateurs réglementaires sans tableur. | Faire mieux (société) / Couvrir (fonds) | Le 6.2 traite les PAI par société dès la DD ; l'agrégation au niveau fonds manque (section 5). |
| 20 | Taxonomie UE / DNSH | Justifier la qualification d'investissement durable. | Faire mieux | Cœur du 6.2 ; couverture publique faible ou non documentée chez tous les outils relevés. |
| 21 | Benchmark EDCI / pairs | Savoir si un KPI ESG est bon ou mauvais par rapport aux pairs. | Couvrir (léger) | Absent du plan ; possible par import d'un référentiel, sans constituer de base propre (section 5). |
| 22 | Plans d'action ESG | Transformer les écarts constatés en engagements suivis. | Couvrir (léger) | Absent du plan ; se greffe sur les tâches du 6.8 (section 5). |
| 23 | Suivi carbone | Calculer les émissions des scopes 1 à 3 et les émissions financées. | Ignorer | Métier à part (facteurs d'émission, PCAF) ; importer les valeurs déclarées pour alimenter les PAI 1 à 3. |
| 24 | Suivi de portefeuille, mapping de reportings | Consolider des reportings de formats différents. | Couvrir | Déjà en 6.5 ; le mapping assisté de colonnes répond au même besoin que les portails, sans imposer un format aux sociétés. |
| 25 | Reporting LP | Produire les rapports périodiques aux investisseurs. | Couvrir (a minima) | Synthèse LP du 6.5 ; ignorer portail LP, appels de fonds et onboarding, couverts par Atominvest et Decile Hub. |
| 26 | Piste d'audit / validation historisée | Prouver qui a validé quoi, sur quelle source. | Faire mieux | Validation ligne par ligne du 6.2 à étendre au mémo et au suivi ; exigence forte pour un fonds Article 9 contrôlé. |

## 4. Où Worms se différencie pour un fonds growth à impact

### Test de l'hypothèse

Hypothèse : « aucun de ces outils ne relie de bout en bout screening, DD financière et DD impact Article 9 dans un seul flux ».

**Verdict : l'hypothèse tient au sens strict, et partiellement comme argument de différenciation.**

Ce qui la soutient :

- Les outils qui relient screening, due diligence et mémo ne mentionnent ni SFDR, ni taxonomie, ni PAI dans les sources lues. Casian couvre le trajet du premier deck à la décision pour des équipes de capital-risque. Hebbia présente Projects comme un dossier continu du premier tri au mémo de comité. V7 Go annonce une couverture du tri de CIM au reporting trimestriel.
- Les outils ESG démarrent après le screening et hors de la DD financière. Novata, Key ESG et Sweep sont centrés sur la collecte auprès des sociétés et le reporting. Dasseti Harvest annonce une couverture « de la due diligence à la sortie », mais sur le seul axe ESG, sans screening de deck ni mémo financier.
- Les plateformes larges (Atominvest : suivi de portefeuille, ESG, reporting LP ; Decile Hub : CRM, mémo, portefeuille, LP) couvrent beaucoup d'étapes, sans instruction d'impact Article 9 ni analyse documentaire de data room.

Ce qui la fragilise :

- La preuve est incomplète : le site de Casian n'a pas pu être lu. L'absence de mention ESG repose sur une seule fiche. À vérifier lors de l'essai.
- V7 Go et Hebbia sont des plateformes génériques à agents et gabarits configurables. Un fonds peut y construire une grille DNSH ou PAI sans que l'éditeur la propose. L'écart est un écart de produit prêt à l'emploi, pas une impossibilité technique.
- Deux demi-chaînes existent : screening → DD → mémo d'un côté (Casian, Hebbia, V7 Go), DD ESG → collecte → reporting de l'autre (Dasseti, Key ESG, Novata). Chaque maillon de Worms existe ailleurs, souvent avec plus de maturité. La différenciation est donc dans la jonction, pas dans une capacité isolée.

### Angles de différenciation

1. **Un seul dossier de preuves pour le financier et l'impact.** Les mêmes documents de data room alimentent le Q&A, le mémo et l'instruction d'impact, avec les mêmes citations et la même règle d'abstention. Ailleurs, la DD financière et la DD ESG vivent dans deux outils, avec deux jeux de données et deux pistes d'audit.

2. **L'impact dès le premier tri.** Les outils ESG interviennent une fois la société en portefeuille ou en DD avancée. Intégrer l'éligibilité Article 9 au score de fit (6.1) évite d'instruire un dossier qui ne passera pas le test d'investissement durable. Aucune source lue ne décrit ce couplage.

3. **Une instruction d'impact avant investissement, pas seulement une collecte après.** Théorie du changement, DNSH, alignement taxonomie et risque de greenwashing (6.2) relèvent du jugement documenté. Les outils ESG relevés sont forts sur la collecte et le calcul (PAI, carbone, EDCI), peu documentés sur la taxonomie et le DNSH. Le recoupement externe (6.6) et le mode contradicteur (6.3), appliqués aux affirmations d'impact, n'ont été vus nulle part.

4. **Continuité entre la DD et le suivi.** Les KPIs et PAI validés en DD deviennent la ligne de base du suivi de portefeuille (6.5). Dans une chaîne à deux outils, cette ligne de base est ressaisie dans la plateforme ESG. L'analyse vivante avec versions et diff (6.7) prolonge cette continuité ; Casian annonce la mise à jour de l'analyse mais pas le diff.

5. **Calibrage growth B2B européen.** Les outils de mémo pour le capital-risque (Casian, Decile Hub, Flybridge) visent l'amorçage, où le deck est la source principale. Hebbia et V7 Go visent le capital-investissement et le crédit, avec des volumes documentaires et des budgets supérieurs. Une série B à D a une data room réelle, des reportings hétérogènes et une trajectoire de KPIs : c'est le cas d'usage du 6.4 et du mapping de colonnes du 6.5.

6. **Outil interne : doctrine du fonds encodée et preuve opposable.** La thèse, la grille d'impact et la validation ligne par ligne historisée appartiennent au fonds. Pour un fonds Article 9, pouvoir montrer qui a validé chaque ligne et sur quelle source compte autant que la vitesse. Le fait que Casian mette en avant l'hébergement à Paris et l'isolation des données indique que ce critère pèse chez les acheteurs.

Limite à garder en tête : Worms ne rattrapera ni les bases de données de Wokelo et Harmonic, ni la comptabilité carbone de Sweep et Key ESG, ni les benchmarks de Novata. Le plan doit prévoir des imports plutôt que des équivalents.

## 5. Top 5 des fonctionnalités vues ailleurs qui manquent au plan

### 1. Grille questions × documents sur la data room

- **Vu chez** : Hebbia (Matrix), V7 Go.
- **Besoin** : poser la même liste de questions à tous les documents et voir les réponses côte à côte ; repérer les trous et les contradictions de la data room.
- **Intégration proposée** : une vue « grille » au-dessus du moteur du 6.4. Une liste de questions enregistrée (la check-list de DD du fonds, questions DNSH et PAI incluses) est exécutée par lots sur une sélection de documents. Chaque cellule porte la réponse, la citation et, le cas échéant, l'abstention. Export CSV. Pas de nouveau moteur : une boucle sur le Q&A existant, avec cache par couple question-document.

### 2. Demande de données périodique aux sociétés du portefeuille

- **Vu chez** : Key ESG (plateforme société, suivi du statut de soumission), Novata, Sweep, Dasseti Harvest (pré-remplissage par IA) ; Atominvest d'après les connaissances du modèle.
- **Besoin** : obtenir les données ESG et KPIs sans relances manuelles ni fichiers de formats différents.
- **Intégration proposée** : réutiliser le questionnaire exportable du 6.2 comme demande périodique. Pour chaque société : un fichier ou un lien de saisie pré-rempli avec les valeurs de la période précédente et celles extraites des documents déjà reçus ; un statut (envoyé, reçu, validé) ; un retour par import dans le mapping du 6.5. Pas de portail avec comptes dans un premier temps.

### 3. Calcul PAI consolidé au niveau du fonds

- **Vu chez** : Novata (calcul, agrégation et reporting aux niveaux fonds et entité), Key ESG (calcul automatisé, sorties PDF et CSV).
- **Besoin** : produire le tableau PAI du fonds à partir des données par société, avec un taux de couverture.
- **Intégration proposée** : dans le 6.5, une agrégation pondérée par la part détenue, selon les formules des normes techniques SFDR. Afficher le taux de couverture et la part de données estimées ou déclarées. Export du tableau. Garder les formules paramétrables, le cadre SFDR étant en révision.

### 4. Positionnement des KPIs ESG par rapport à un référentiel (EDCI)

- **Vu chez** : Key ESG (benchmarks EDCI, envoi par API), Dasseti Harvest (EDCI, Clarity AI), Novata (benchmarks propres).
- **Besoin** : interpréter un KPI ESG en le comparant à des pairs ; répondre aux LP qui demandent le format EDCI.
- **Intégration proposée** : aligner le dictionnaire de KPIs du 6.5 sur les métriques EDCI. Permettre l'import d'un fichier de référence (celui que reçoivent les membres EDCI, ou un référentiel interne) et afficher la position de chaque société par quartile. Aucune base de benchmark à constituer.

### 5. Plans d'action ESG reliés aux constats de la DD

- **Vu chez** : Key ESG (objectifs et plans d'action par société, visibles du gérant). Annoncé pour Atominvest dans le brief, non confirmé par la recherche.
- **Besoin** : transformer un écart (DNSH, PAI hors seuil, risque de greenwashing) en engagement daté et suivi jusqu'à sa clôture.
- **Intégration proposée** : chaque constat du 6.2 peut générer une action dans les tâches du 6.8, avec responsable, échéance et KPI cible. Le suivi du 6.5 affiche l'avancement et la synthèse LP reprend les actions ouvertes et closes. Réutilise deux modules existants.

### Ce que Worms V1 en a fait

| Fonctionnalité | État dans la V1 |
|---|---|
| Grille questions × documents | Livrée en version légère : grille champs × documents dans l'onglet Screening |
| Demande de données aux sociétés du portefeuille | Livrée : demande de données DOCX par société, après validation |
| PAI consolidés au niveau du fonds | Livrée : vue fonds avec couverture par indicateur ; pondération par quote-part en feuille de route |
| Positionnement face au référentiel EDCI | Reportée (`ROADMAP.md`) : demande un jeu de référence |
| Plans d'action ESG reliés aux constats | Livrée via les tâches rattachées à une ligne de la grille impact |

### Candidats écartés du top 5

- **Comparables depuis l'historique de deals** (Dili avant pivot) : besoin réel, mais dépend d'un historique que Worms n'a pas encore ; le seul outil qui en faisait son cœur a changé d'activité.
- **Alertes de signaux** (Harmonic) : relève du sourcing, hors périmètre ; la veille sur participations est déjà en bonus.

## 6. Sources

Aucune de ces pages n'a pu être chargée directement. Les URL ci-dessous sont celles remontées par la recherche du 2026-11-18 et dont le résumé a servi au relevé.

### Casian

- https://getcasian.com (échec de chargement)
- https://getcasian.com/screening (échec de chargement)
- https://f4.fund/startups/getcasian (échec de chargement ; résumé de recherche utilisé)

### V7 Go

- https://www.v7labs.com/vertical/private-equity
- https://www.v7labs.com/sub-industry/private-equity
- https://www.v7labs.com/go/agents/ai-data-room-analysis
- https://www.v7labs.com/due-diligence-automation
- https://www.v7labs.com/use-cases/dataroom-ic-memo
- https://www.v7labs.com/blog/ai-pitch-deck-analysis
- https://v7labs.com/blog/cim-to-crm-private-equity-ai
- https://www.v7labs.com/go (échec de chargement)

### Wokelo

- https://www.trustradius.com/compare-products/wokelo-ai
- https://www.wokelo.ai/blog/wokelo-pitchbook-raising-the-bar-for-ai-powered-investment-research
- https://www.cbinsights.com/company/wokelo/alternatives-competitors
- https://corpdev.ai/corpdev-ai-vs-wokelo (comparatif d'un concurrent)
- https://www.wokelo.ai (échec de chargement)

### Dili

- https://techcrunch.com/2024/02/19/dili-wants-to-automate-due-diligence-with-ai/
- https://www.ycombinator.com/launches/J1e-dili-accelerating-due-diligence-with-ai
- https://dataconomy.com/tools/dili-ai/
- https://www.cbinsights.com/compare/dili-vs-wokelo
- https://runtimewire.com/es/article/dili-15m-series-a-khosla-capital-project-compliance (pivot)
- https://seedtable.com/companies/dili/funding-rounds/series-a-2026-07
- https://www.caplight.com/company/dili
- https://kando.tech/company/dili

### Hebbia

- https://www.hebbia.com/blog/introducing-projects
- https://www.hebbia.com/blog/how-private-equity-teams-use-hebbia
- https://www.hebbia.com/blog/introducing-matrix-2-0
- https://www.hebbia.com/blog/the-disclosure-october-2025
- https://www.hebbia.com/blog/the-disclosure-march-2026
- https://www.hebbia.com/resources/ic-memo-best-practices
- https://tooliverse.ai/tools/hebbia
- https://neurons-lab.com/articles/hebbia-vs-rogo/
- https://www.v7labs.com/blog/hebbia-alternatives (comparatif d'un concurrent)
- https://www.hebbia.com/product (échec de chargement)

### Flybridge Memo Generator

- https://www.flybridge.com/ideas/the-bow/behind-the-curtain-unveiling-our-ai-powered-investment-memo-generator
- https://businessinsider.nl/a-vc-firm-created-an-ai-agent-powered-investment-memo-generator-its-the-latest-example-of-how-ai-is-coming-for-venture-firms/
- https://github.com/danielp1234/memo-generator (dépôt non lu ; adresse issue d'une page miroir, à vérifier)

### Affinity

- https://www.affinity.co/press-release/elevating-private-capital-productivity-ai-automation
- https://support.affinity.co/s/article/How-to-set-up-your-account-for-Deal-Assist
- https://www.affinity.co/blog/relationship-intelligence
- https://www.affinity.co/product/artificial-intelligence
- https://www.affinity.co/blog/new-affinity-crm-features-winter-release
- https://www.affinity.co/blog/affinitys-latest-releases-automation-builder-affinity-ios-and-more
- https://www.getapp.com/crm-software/a/affinity-1

### Decile Hub

- https://decilegroup.com/decile-hub
- https://decilegroup.com/articles/ai-in-vc
- https://decilegroup.com/articles/venture-capital-ai-tools
- https://decilegroup.com/posts/43892-what-are-the-latest-ai-tools-on-decile-hub
- https://govclab.com/2025/04/12/ai-for-vc/
- https://fi.co/insight/venture-capital-crm

### Harmonic

- https://www.harmonic.ai/
- https://harmonic.ai/case-study/sorenson-capital
- https://harmonic.ai/solutions/growth
- https://harmonic.ai/blog/harmonic-vs-sourcescrub
- https://www.tryfundable.ai/blog/harmonic-vs-fundable (comparatif d'un concurrent)
- https://crustdata.com/learn/why-harmonic-doesnt-give-your-fund-a-sourcing-edge (comparatif d'un concurrent)

### Novata

- https://www.businesswire.com/news/home/20231115594727/en
- https://www.esgtoday.com/novata-adds-sfdr-reporting-capabilities-to-private-markets-esg-data-platform/
- https://www.esgtoday.com/novata-launches-benchmarks-to-enable-private-markets-investors-to-compare-esg-performance/
- https://www.newprivatemarkets.com/in-brief-novata-launches-esg-benchmarks/
- https://yespress.io/novata

### Atominvest

- https://atominvest.co/resources/integrating-esg-strategies-into-portfolio-management-tools-and-techniques-for-sustainable-investing
- https://netzerocompare.com/software/atominvest-esg-impact-management
- https://g2.com/products/atominvest/reviews

### Key ESG

- https://www.keyesg.com/plans/private-equity
- https://www.keyesg.com/solutions/fund-manager-platform
- https://www.keyesg.com/KEY-ESG-for-SFDR
- https://www.keyesg.com/KEY-ESG-for-EDCI
- https://www.keyesg.com/article/key-esg-announces-launch-of-edci-api-integration
- https://intercom.help/key-esg/en/articles/16109547-getting-started-with-targets-and-action-plans-at-key-esg
- https://intercom.help/key-esg/en/articles/13413364-getting-started-with-the-invest-europe-framework
- https://www.keyesg.com/article/key-esg-enables-ambienta-to-drive-value-creation-across-its-portfolio-of-global-companies

### Sweep

- https://www.sweep.net/finance/private-markets
- https://www.sweep.net/industry/private-markets/
- https://www.sweep.net/sfdr
- https://www.sweep.net/financed-emissions
- https://www.sweep.net/insights/esg-data-convergence-initiative-edci-what-do-you-need-to-know
- https://www.sweep.net/guides/your-guide-to-sfdr-compliance

### Dasseti Harvest

- https://www.dasseti.com/harvest
- https://www.dasseti.com/harvest/use-cases
- https://www.dasseti.com/harvest/ai
- https://www.dasseti.com/harvest/about
- https://www.dasseti.com/insights/why-we-relaunched-as-harvest
- https://www.dasseti.com/insights/galvanize-selects-harvest-by-dasseti-to-power-esg-and-impact-data-management-across-venture-and-growth-portfolio
- https://netzerocompare.com/software/harvest-dasseti
- https://www.dasseti.com (rattachement à Nasdaq eVestment)

### Contexte réglementaire (source secondaire, non vérifiée)

- https://www.fiegenbaum.solutions/en/blog/esg-private-equity-venture-capital-sustainable-growth-returns
