> **Archive, in French.** Written during the first build of Worms (November 2026) and kept as written. Current documentation is in English in [`docs/`](..).

# Progression

Journal par phase : ce qui marche, ce qui reste, les choix faits. Les arbitrages détaillés sont
dans `DECISIONS.md`.

## Phase 0 — Cadrage et benchmark

- **Fait.** Repo vide au départ. `PLAN.md`, `CLAUDE.md`, `BENCHMARK.md` (26 fonctionnalités,
  14 outils).
- **Résultat du benchmark.** L'hypothèse centrale tient : aucun outil relevé ne relie screening,
  due diligence financière et due diligence impact Article 9. Cinq fonctionnalités manquaient au
  plan ; quatre sont livrées, une est en feuille de route.
- **Limite.** Les sites des outils n'étaient pas joignables depuis la session : le benchmark
  repose sur des recherches web et sur les connaissances du modèle, signalées cellule par
  cellule. L'essai Casian n'a pas pu être fait.

## Phase 1 — Design system

- **Fait.** Tokens dans `src/styles/tokens.css`, logo en six fichiers SVG, bibliothèque de
  composants, page `/design`, thème sombre, `DESIGN.md` avec contrastes mesurés (tout le texte
  passe AA).
- **Choix.** Geist embarquée plutôt qu'Inter téléchargée ; animations en CSS, sans bibliothèque.

## Phase 2 — Socle

- **Fait.** 26 tables, migrations, comptes par rôle, cloisonnement par deal, ingestion PDF, XLSX,
  DOCX et PPTX, tâches de fond, seed automatique, mode démo.
- **Choix.** Postgres embarqué quand Docker n'est pas là : le même code tourne des deux façons.
  Un « seed » est le chargement initial des données de démonstration.

## Phase 3 — Screening

- **Fait.** Fiche de 16 champs, score sur 6 critères pondérés par la thèse, red flags, dix
  questions, grille champs × documents, thèse paramétrable avec reclassement immédiat.

## Phase 4 — Q&A

- **Fait.** Recherche hybride (par mots et par vecteurs), réponses en flux avec citations,
  abstention, historique, 30 questions d'évaluation.

## Phase 5 — Mémo IC

- **Fait.** Onze sections, risques en tête, édition, régénération par section, mode
  contradicteur, exports DOCX et PDF avec liste des sources.

## Phase 6 — Impact

- **Fait.** Grille en six sections sur référentiels versionnés (14 PAI, 6 objectifs DNSH,
  garanties minimales, extrait de taxonomie), validation et correction en un clic, historique
  par ligne, questionnaire exportable.

## Phase 7 — Portefeuille

- **Fait.** Lecture de reportings XLSX et PDF, mapping proposé puis validé et mémorisé, schéma
  unique de 13 indicateurs, alertes d'écart au budget et d'engagements d'impact, vue fonds,
  synthèse LP, demande de données.

## Phase 8 — Recoupement, analyse vivante, collaboration

- **Fait.** Statut par affirmation avec sources externes ; versions avec diff et explication ;
  commentaires, tâches rattachables à un constat, vote, « creuser ce point ».

## Phase 9 — Polish

- **Fait.** Palette de commandes, raccourcis, états vides, pages d'erreur, squelettes de
  chargement, revue visuelle en clair et en sombre, cinq corrections listées dans `DESIGN.md`.

## Phase 10 — Retours après la première livraison

- **Entrée par email.** Nouvel écran « Boîte de réception » : les emails reçus sont lus, leurs
  pièces jointes gardées, un dossier de rattachement proposé ; un clic les met dans la boucle et
  relance l'analyse. Sources : emails d'exemple, fichiers `.eml` déposés, relève IMAP de la boîte.
- **Réunions : carapace.** Une note de réunion saisie dans un dossier est indexée et citée comme
  une source. Le contrat des futurs fournisseurs est écrit ; aucun n'est branché, et l'écran des
  connecteurs le dit.
- **Interface allégée.** Les sources n'apparaissent plus qu'au survol. Le screening tient en un
  verdict, quatre chiffres et les points d'attention ; fiche complète, grille des documents et
  questions se déplient. La grille impact est en lignes repliables. Le calcul du score s'affiche
  au survol.
- **Palette.** Fond en gris cassé mat. Rappel de la couleur de marque sur la tête du
  logo et les repères actifs. Contrastes remesurés : tout le texte passe AA.
- **Courbes.** Interpolation lissée sans dépassement, aire en fondu, budget en pointillé, valeurs
  au survol.
- **Limites propres à cette phase.** La relève IMAP n'a pas été testée contre une vraie boîte.
  La couleur de marque est approchée (pas de code officiel public). Les séries du jeu d'exemple
  étant presque linéaires, les courbes restent proches de droites.

## Phase 11 — Chasse au gras et visite

- **Chasse au gras.** Une soixantaine de phrases d'aide, de sous-titres explicatifs et de notes
  de bas d'écran supprimées sur tous les écrans. Titres de page réduits à un nom. Le parcours de
  démo (33 vérifications) passe toujours.
- **Fond** repassé en blanc cassé, plus clair. Contrastes remesurés, tout le texte passe AA.
- **Artefact.** `npm run artifact` : une réplique autonome du site, en une page, publiée comme
  artefact. Vérifiée en largeur bureau et téléphone, sans erreur de script ni débordement.
- **Visite.** `npm run preview` : le site en production, connecté d'office en Associate, derrière
  un relais qui le rend utilisable depuis un volet d'aperçu.

## Phase 12 — Écran « Aujourd'hui »

- **Fait.** Nouvel écran d'accueil : la liste de ce qui attend une action, calculée depuis l'état
  réel des dossiers (tâches ouvertes, emails en attente, mapping à valider, vote manquant, mémo et
  grille impact à valider, alertes critiques, changement de score récent). Bascule Moi / Équipe
  selon le compte et son rôle, création de tâche, tâche cochée sur place.
- **Choix.** Aucune saisie propre à cet écran : une ligne disparaît quand l'action est faite là
  où elle se fait. Conçu à partir d'un écran de référence fourni, sans en reprendre ni les textes
  ni la disposition.
- 58 tests, parcours de démo à 36 vérifications. L'artefact de visite est republié avec cet écran.

## Phase 13 — Dealflow, tri, équipe, fiche en entonnoir

- **Demandé.** Une page de type CRM qui centralise les dossiers par étape, avec tri des decks à
  la réception, base des rejets, staffing et discussion par dossier. Puis : une fiche de dossier
  plus claire, où l'analyste voit d'abord de quoi décider et ne creuse que s'il le veut ; pas de
  discussion avant le premier call. Fond en blanc cassé.
- **Fait.**
  - **Dealflow** (ancien « Pipeline ») : tableau à cinq colonnes, glisser-déposer, vues liste et
    rejets, filtre « mes dossiers » (ceux où l'on est staffé, ou qu'on a reçus).
  - **Tri** : rejeter (motif obligatoire, conservé) ou continuer (premier call), depuis la carte
    ou la fiche. Un rejet se rouvre.
  - **Aperçu** : activité, thèse, marché, technologie et moat, différenciation, cinq chiffres ;
    le deck à un clic ; une question en un mot. Le reste se déplie. Les onglets suivent l'étape :
    deux pour un deck reçu, sept en dernière phase.
  - **Équipe** : staffing, discussion réservée aux personnes staffées, message attachable à un
    chiffre ; tâches, vote et points creusés y sont regroupés.
  - **Le ver du dossier** : parcours et temps passé par étape, sur les cartes et sur la fiche.
- **Comment c'est fait, simplement.** Chaque dossier porte une étape et la date de son entrée
  dans cette étape. Chaque changement est inscrit au journal d'audit, et c'est ce journal qui
  donne le temps passé à chaque étape. Le staffing est une simple liste « dossier, personne ».
  La discussion réutilise la table des commentaires : un message est un commentaire qui dit de
  quoi il parle. Les règles (pas de discussion avant le premier call, écriture réservée à
  l'équipe) sont appliquées par le serveur, pas seulement par l'écran.
- **Vérifié.** 63 tests (5 nouveaux sur le dealflow), évaluations au niveau de référence,
  parcours de démo à 49 vérifications en build de production, visite autonome testée (bureau et
  téléphone) et republiée.
- **Limites.** Le glisser-déposer ne fonctionne pas au doigt sur téléphone : on y change d'étape
  depuis la fiche. Les sept fiches d'exemple n'ont pas de document. La discussion se met à jour
  par relève périodique, pas en temps réel.

## Phase 14 — Fond blanc, couleur de marque, IBM Plex

- **Demandé.** Fond blanc, davantage de finitions dans la couleur de marque, une police plus professionnelle
  que Geist.
- **Fait.** Fond et cartes en blanc, gris neutres. Rouge : filet en haut de l'écran, action
  « Déposer un deck » en aplat, icône de l'élément actif, filet sous chaque titre de page, survol
  des boutons principaux et des cartes du dealflow, chevron d'un bloc déplié, soulignés. Police
  IBM Plex Sans et Mono, embarquée. Page `/design` et `DESIGN.md` à jour (D47).
- **Vérifié.** Contrastes recalculés, tout le texte passe AA. Visite autonome regénérée et
  republiée, contrôlée en bureau, téléphone (aucun débordement) et thème sombre.

## Phase 15 — Portefeuille : sociétés, boards, nouvelles

- **Demandé.** Un portefeuille qui montre les sociétés, pas leurs métriques ; en cliquant, les
  nouvelles (prochain board, informations récentes). Une place pour le logo à chaque fois qu'une
  société est nommée.
- **Fait.**
  - **Portefeuille** : une carte par société, triées par prochain board ; indicateurs SFDR repliés.
  - **Page société** : prochain board (date, lieu, ordre du jour), boards précédents, fil de
    nouvelles sourcées, saisie d'un board ou d'une nouvelle, retrait. Reporting et indicateurs
    repliés, ouverts d'office s'il y a une alerte ou un mapping à valider.
  - **Aujourd'hui** : « Préparer le board » quand il tombe dans les quatorze jours.
  - **Logo** : `deals.logo_url` et `CompanyLogo` sur tous les écrans qui nomment une société.
  - **Jeu d'exemple** : trois participations fictives (Loomcycle, Heliogrid, Voltfleet)
    avec boards et nouvelles ; la colonne « Investi » du dealflow n'est plus vide.
    Les reportings d'Oriel sont datés comme reçus, 40 jours après la fin du trimestre.
  - Durées longues du dealflow abrégées (« 2 ans ») ; le compteur « en cours » exclut les
    participations.
- **Vérifié.** 67 tests (4 nouveaux sur le fil), parcours de démo à 51 vérifications, visite
  regénérée et republiée (bureau, téléphone, sombre).
- **Limites.** Aucun logo n'est récupéré automatiquement. Pas de veille de presse : les
  nouvelles entrent par saisie ou par ce que le dossier contient déjà.

## Phase 16 — Aujourd'hui et Fonds sur la trame de référence, thèse en questionnaire

- **Demandé.** « Aujourd'hui » sur la disposition d'un écran fourni ; une section « Fonds » de même
  disposition, qui contient la thèse ; la thèse en questions : curseurs simples ou doubles, choix des
  secteurs, réponses en phrases.
- **Fait.**
  - **Aujourd'hui** : titre et date, « Ajouter une tâche » ; cartes « Dossiers actifs » et
    « Priorités du jour » ; bandeau de synthèse (tâches, boards, alertes, votes, emails) et
    « Voir les changements » ; « Mes priorités / Équipe », filtre par dossier, recherche.
  - **Fonds** : cartes « Participations » et « Dossiers en cours », bandeau de la thèse enregistrée,
    onglets Thèse, Équipe (personnes et dossiers staffés, avec logos), Référentiels (versions et
    sources des fichiers de `referentials/`).
  - **Thèse** : seize questions numérotées en quatre groupes ; taille de tour et séries en curseurs
    doubles, ARR minimal en curseur simple, lead ou co-lead, onze secteurs, cinq réponses en
    phrases, pondérations du score avec le classement à côté ; enregistrement validé côté serveur.
- **Vérifié.** 70 tests (3 nouveaux sur la thèse), parcours de démo à 52 vérifications, visite
  regénérée et republiée (bureau, téléphone, sombre, filtres et enregistrement testés).
- **Remarque.** Les deux captures fournies étaient identiques ; « Fonds » suit donc la même trame
  que « Aujourd'hui ».

## Phase 17 — Ajouter une startup

- **Demandé.** Le parcours d'ajout d'une startup d'un outil de référence : le deck vient avec la
  startup, les champs se remplissent dès que possible, le deck se lit dans le site, l'analyse IA se
  lance à la demande (modèle pas encore branché).
- **Fait.**
  - **Modale « Ajouter une startup »** (bouton de la barre latérale, du dealflow, raccourci `n`) :
    deck et documents (deck détecté, retirer), nom, site, source, activité, secteur, ville, tour,
    montant, fonds. Chaque valeur lue dans le deck porte sa page.
  - **Dossier** : étape en menu à côté du nom, rangée Responsables · Source · Site · Fonds ·
    Prochaine décision, onglets à venir verrouillés, « Analyse initiale en attente » avec
    « Lancer l'analyse » (suivi étape par étape), lecteur de deck sur place ; le deck d'un dossier
    déjà analysé se lit en bas de l'aperçu.
  - **Deck d'exemple fictif** (`demo/samples/`, `node scripts/sample-deck.mjs`) pour essayer.
- **Vérifié.** 72 tests (2 nouveaux sur la lecture du deck), parcours de démo à 55 vérifications
  dont l'ajout d'une startup de bout en bout, visite regénérée et republiée (lecteur pdf.js testé,
  repli texte testé, téléphone sans débordement).
- **Limites.** La lecture repose sur des règles : un deck en image seule (scanné) ne pré-remplit
  que le nom, tiré du fichier. Le lecteur du navigateur ne s'affiche pas dans un navigateur sans
  écran (tests automatisés) ; il s'affiche dans Chrome, Edge, Firefox et Safari.

## Phase 18 — Mes dossiers, messagerie, analyse initiale structurée

- **Demandé.** Un accès direct à ses dossiers ; une messagerie comme celle d'un outil de
  référence ; la structure de rendu de son analyse initiale.
- **Fait.**
  - **Mes dossiers** dans la barre latérale : logo et nom, un clic vers la fiche (ou la page
    société pour une participation).
  - **Messages** : Général, messages privés, groupes ; nouvelle conversation (message privé ou
    groupe), mentions avec liste de choix au clavier, non-lus et mentions dans la barre latérale,
    panneau Membres, relève périodique ; mention non lue dans Aujourd'hui.
  - **Analyse initiale** : l'avis et la fraîcheur des chiffres, ce qui ferait changer l'avis, à
    suivre, cinq notes vérifiées ou déclarées, chiffres clés, deck face aux sources, fondateurs et
    avis sur l'équipe, modèle économique, traction, equity story, concurrence, marché et capital,
    risques, questions pour l'appel, puis « Pour aller plus loin » (points d'attention, comment
    l'avis est calculé, analyse détaillée, questions complémentaires, sources publiques) et le
    deck. « Relancer l'analyse ».
- **Vérifié.** 75 tests (messagerie, synthèse en mode connecté sur faux serveur), évaluations au
  niveau, `demo:build` vert avec contrôle des citations de la synthèse, parcours de démo à 59
  vérifications, visite regénérée et republiée.
- **Limites.** L'export du one-pager n'est pas fait. La synthèse n'existe en démo que pour
  Oriel ; un dossier analysé avant cette version garde l'ancien aperçu.

## Phase 19 — Véhicules du fonds, retour à Geist

- **Demandé.** Revenir à la police d'avant ; que Worms fasse la différence entre les véhicules
  du fonds, dans la partie Fonds.
- **Fait.**
  - **Police** : Geist, comme avant l'essai d'IBM Plex.
  - **Fonds › Véhicules** (premier onglet) : quatre stratégies, sept véhicules ; pour chaque
    programme, le véhicule principal, son parallèle et ses SPV, avec taille (publique, sourcée,
    ou démonstration), statut, déploiement, participations et dossiers pressentis.
  - **Fiche véhicule** : taille et part du programme, conditions, mandat, programme,
    participations portées (montant, part du véhicule, détention), dossiers pressentis avec leur
    statut au regard du mandat.
  - **Dossier** : le champ Fonds devient le véhicule pressenti, en menu, avec « Dans le
    mandat », « Hors mandat » ou « Mandat à vérifier » et le détail des contrôles en infobulle.
  - **Société** : « Détenue via » liste la part de chaque véhicule. **Ajout d'une startup** : le
    véhicule se choisit dans la modale.
  - La Thèse passe dans son propre onglet (`/fund/thesis`).
- **Vérifié.** 78 tests (3 nouveaux sur les véhicules), parcours de démo à 63 vérifications,
  visite regénérée et republiée.
- **Limites.** Les véhicules se décrivent dans `config/vehicles.json`, pas encore à l'écran.
  Les indicateurs de performance (appels, distributions, TVPI, TRI) ne sont pas suivis.

## Phase 20 — Logo récupéré sur le site de la société

- **Demandé.** Récupérer automatiquement le logo d'une société sur son site, pour qu'il se mette
  dans les cases.
- **Fait.**
  - À la création d'un dossier avec un site, le logo est cherché en arrière-plan ; la page du
    dossier se recharge une fois s'il arrive après son affichage.
  - Le logo de la page du dossier et de la page société ouvre un menu : « Chercher le logo sur le
    site », « Retirer le logo ». Il apparaît partout où la société est nommée (dealflow, Mes
    dossiers, portefeuille, véhicules, Aujourd'hui).
  - `npm run logos:fetch` rattrape les dossiers existants qui ont un site et pas de logo.
  - `WORMS_LOGO_FETCH=0` désactive la récupération (documenté dans `.env.example`).
- **Vérifié.** 4 tests sur un faux site local (classement des icônes, refus des adresses
  internes, type lu dans le contenu, redirection, favicon en dernier recours, désactivation),
  `npm run check`, parcours de démo à 63 vérifications sur base neuve, visite testée dans un
  navigateur avec un faux site.
- **Limites.** Les sites du jeu d'exemple sont fictifs : leurs sociétés gardent leurs initiales.
  Un logo horizontal sans icône carrée est réduit dans la case.

## Phase 21 — Sociétés d'exemple tech, en anglais, avec logos

- **Demandé.** De vrais logos sur les sociétés d'exemple, des noms tech en anglais, des
  descriptifs de sociétés tech.
- **Fait.**
  - Dossier complet : Oriel Carbon, logiciel de comptabilité carbone et place de marché de
    crédits. Documents, emails et cache régénérés.
  - Fiches de dealflow : Strata Twin, Nereus Labs, Furrow AI, Thermion, Routeline Health,
    Cargoloop, Rubblr ; participations : Loomcycle, Heliogrid, Voltfleet. Descriptifs et fils
    d'actualité réécrits autour du logiciel, des données et des capteurs.
  - Deck d'exemple de l'ajout de startup : Torvik Robotics.
  - Onze logos SVG dessinés (`demo/logos/`), chargés au seed, présents dans la visite.
- **Vérifié.** `demo:build` sans citation introuvable, 82 tests, évaluations, parcours de démo
  à 63 vérifications sur base neuve, visite contrôlée dans un navigateur (aucun ancien nom).

## Phase 22 — Mes dossiers repliable

- **Fait.** La section « Mes dossiers » de la barre latérale se replie et se déplie. Une petite
  flèche dessinée, dans une pastille, pivote d'un quart de tour. Repliée, la section affiche le
  nombre de dossiers ; l'état est retenu par navigateur. Même comportement dans la visite.
- **Vérifié.** 82 tests, parcours de démo à 63 vérifications sur base neuve, repli et mémoire de
  l'état contrôlés dans un navigateur, dans l'app et dans la visite.

## Phase 23 — Messagerie reliée au site

- **Demandé.** Que la messagerie pointe directement vers les éléments du site : taguer un
  dossier, une personne, un deck ; « @deck peux-tu me l'analyser @Sacha » ; plus rapide.
- **Fait.**
  - « @ » propose les personnes, les dossiers et leurs documents (deck en tête, documents du
    dossier déjà cité d'abord), au clavier. « p. 4 » après un document cite la page.
  - Dans le message, chaque référence est une pastille ouvrable : le dossier, le document à la
    bonne page, la conversation privée avec la personne.
  - Un dossier fermé au lecteur s'affiche « dossier restreint » ; la saisie prévient avant
    l'envoi qui ne pourra pas l'ouvrir.
  - Chaque message qui me mentionne est une ligne d'Aujourd'hui (qui, quoi, quel dossier) qui
    ouvre le message mis en avant ; le résumé compte les demandes.
  - « Partager » sur l'en-tête d'un dossier, le deck et chaque document : message déjà rédigé,
    envoyé à une conversation ou une personne sans quitter la page.
  - Messages d'exemple qui citent le deck d'Oriel Carbon à la page 4, la note d'impact, Voltfleet.
  - Visite : mêmes références, saisie, pastilles, partage et demandes dans Aujourd'hui.
- **Vérifié.** 87 tests (5 nouveaux : libellés résolus par lecteur, dossier restreint sans fuite
  du nom, citation interdite d'un dossier fermé, page hors document, demande dans Aujourd'hui puis
  lue), parcours de démo à 64 vérifications sur base neuve (dont un deck cité à la page 3),
  parcours complet contrôlé dans un navigateur, thème sombre, visite testée.

## Phase 24 — Compte et paramètres

- **Demandé.** Descendre « Connecteurs et journal » en bas de la barre latérale, au-dessus du nom ;
  rendre le nom cliquable pour paramétrer son compte, sur le modèle d'Affinity.
- **Fait.**
  - Barre latérale : Connecteurs et journal, l'état du modèle, puis le nom, qui ouvre le menu du
    compte (profil, notifications, boîte de réception, apparence et accueil, sécurité, thème
    sombre, déconnexion). Aussi dans la palette (g c).
  - Paramètres du compte (`/settings`) : profil (nom, fonction ; email et rôle en lecture),
    notifications (types qui entrent dans Mes priorités, pastille des messages), boîte de
    réception (boîte du fonds, expéditeurs ignorés avec le nombre d'emails masqués), apparence
    (thème, page d'accueil), sécurité (changement de mot de passe, activité du compte).
  - Effets réels : redirection après connexion, filtre de Mes priorités, pastille, boîte et
    compteur d'emails filtrés pour la personne seulement.
  - Correctif : après le choix d'une suggestion « @ », le curseur se place sans délai ; une
    frappe rapide ne s'intercale plus.
  - Visite : même barre latérale, même menu, même page, préférences retenues dans le navigateur.
- **Vérifié.** 93 tests (6 nouveaux sur le compte), parcours de démo à 66 vérifications sur base
  neuve (dont le menu du compte et l'enregistrement du profil), captures en clair et en sombre,
  visite testée dans un navigateur.

## Phase 25 — Fonds, fiche véhicule, barre latérale, recherche, Mon profil

- **Demandé.** Une recherche en haut de la barre latérale ; une barre latérale réorganisée ;
  compléter le compte (profil, organisation, photo, langue, fuseau, thème, notifications, rôle) ;
  « Ajouter un véhicule » en modale avec deux véhicules d'exemple ; Fonds et fiche véhicule calqués
  sur la référence.
- **Fait.**
  - Véhicules en base (migration 0008), création et modification en modale, passage en
    historique. Fonds : bandeau (société de gestion, engagé, investi, participations), onglets
    Tous, Actifs, Historiques, recherche, tableau, vue rapide à droite.
  - Fiche véhicule : Vue d'ensemble, Portefeuille, Thèse (stades, tickets, géographies, secteurs ;
    brouillon ou publication), Analyses (verrouillé), Équipe et droits.
  - Barre latérale : organisation, recherche, trois parties nommées, Mes dossiers, outils, compte.
  - Recherche ⌘K : dossiers avec leur description, documents, véhicules, personnes, pages,
    actions, nombre de résultats.
  - Mon profil : carte d'identité, photo, préférences de travail, rôle et accès, enregistrement
    unique. Apparence : clair, sombre, automatique. Notifications : tâches assignées, mentions et
    réponses, récapitulatif hebdomadaire (« Votre semaine » dans Aujourd'hui).
  - Visite : mêmes écrans.
- **Vérifié.** 97 tests (véhicules réécrits, compte étendu), parcours de démo à 68 vérifications
  sur base neuve (création d'un véhicule, vue rapide, fiche, contrôle de thèse d'un dossier), visite
  testée dans un navigateur.

## Phase 26 — Revue complète, cartes du dealflow, fiches de société

- **Demandé.** Revue du site (informations peu claires ou en double, écrans à simplifier),
  cartes du dealflow réduites au secteur et au ticket sur le tour, menus de l'en-tête au survol,
  fiches de société avec le deck, revue du code et de son architecture.
- **Fait.**
  - Cartes : logo, nom, secteur, jauge « ticket / tour » ; ticket saisissable dans l'en-tête.
  - Bouton d'étape refait (jauge à cinq crans, parcours au survol) ; menus responsables et
    véhicule au survol ; chaque véhicule dit si le dossier entre dans sa thèse.
  - Fiches : le deck s'affiche en premier ; sans deck, « Deck non reçu » et « Déposer le deck » ;
    decks d'exemple pour les cinq fiches à l'instruction ; onglets à venir regroupés.
  - Revue de code et revue de parcours, corrections listées dans D66.
  - Visite : mêmes changements.
- **Vérifié.** 100 tests (3 nouveaux sur les durcissements), parcours de démo à 68 vérifications
  sur base neuve, visite contrôlée dans un navigateur.

## Phase 27 — Étapes renommées, colonnes resserrées

- **Demandé.** Premier call devient Phase 1, Dernière phase devient Phase 2, placée avant la due
  diligence ; colonnes du dealflow compactes quand elles se remplissent, dépliables d'une flèche.
- **Fait.** Étapes et clés renommées (migration 0011), libellés partout (onglets, menus, messages,
  réglages, visite). Colonnes resserrées en liste au-delà de quatre dossiers, dépliées par la flèche,
  bornées à la hauteur de l'écran. Huit decks reçus d'exemple, avec deck PDF et logo.
- **Vérifié.** 100 tests, parcours de démo à 68 vérifications sur base neuve, visite sans erreur.

## Phase 28 — Portefeuille par véhicule, bandeau de page

- **Fait.** « Investi » devient « Portefeuille ». Cartes du dealflow : stade du tour en pastille,
  montant seulement une fois investi. Portefeuille : tableau SFDR retiré, cartes à pastilles
  (stade, investi / tour, secteur), menu fonds entier ou véhicule. Bandeau fin sur toutes les
  pages avec fil d'Ariane et barre latérale masquable (⌘B). Même chose dans la visite.
- **Vérifié.** 100 tests, parcours de démo à 70 vérifications sur base neuve (filtre par
  véhicule et barre masquée d'une page à l'autre ajoutés), visite contrôlée en clair et en sombre.

## Phase 29 — Périmètre par véhicule, thèse allégée, accueil, connecteurs lisibles

- **Fait.** Sélecteur de véhicule sous le logo (filtre dealflow et portefeuille), nom du fonds
  modifiable, thèse en cadrage avec réglages du score repliés, bouton d'ajout dans le Dealflow,
  nouveau logo, phrase d'accueil, page Connecteurs et journal en onglets, journal en phrases,
  ménage du code mort. Même chose dans la visite.
- **Vérifié.** 100 tests, parcours de démo à 70 vérifications sur base neuve, visite sans erreur.

## Phase 30 — Page Équipe

- **Fait.** Équipes nommées (création, modification, suppression), filtre par équipe, une ligne
  par personne avec ses chiffres, fiche personne avec dossiers en cours et portefeuille, raccourci
  pour écrire. Même chose dans la visite.
- **Vérifié.** 102 tests (2 nouveaux sur les équipes), parcours de démo à 72 vérifications sur
  base neuve, visite sans erreur.

## Phase 31 — Logo C, chasse au texte inutile

- **Fait.** Mot-symbole en chasse fixe avec point de marque ; une vingtaine de lignes, légendes et
  compteurs redondants retirés de l'app et de la visite.
- **Vérifié.** 102 tests, parcours de démo à 72 vérifications sur base neuve, visite sans erreur.

## Phase 32 — Secteurs élargis, lignes compactes espacées

- **Fait.** Quarante secteurs par famille, ajout et retrait d'un secteur propre au fonds ; lignes
  compactes du Dealflow séparées les unes des autres. Même chose dans la visite.
- **Vérifié.** 103 tests, parcours de démo à 72 vérifications sur base neuve, visite sans erreur.

## Phase 33 — Filet de marque retiré, secteurs compacts

- **Fait.** Filet rouge du haut d'écran supprimé. Secteurs de la thèse : les retenus en tête, le
  catalogue dans une zone filtrable et défilable, dépliable à la demande ; un filtre sans résultat
  propose d'ajouter le secteur tapé. Même chose dans la visite.
- **Vérifié.** 103 tests, parcours de démo à 72 vérifications sur base neuve.

## Phase 34 — Mise en page fluide

- **Fait.** Le contenu occupe toute la largeur disponible, avec des marges qui grandissent avec
  l'écran (au lieu d'une colonne de 1 120 px centrée) ; la messagerie tient exactement dans la
  hauteur de l'écran ; le portefeuille passe à quatre colonnes sur très grand écran. Même chose
  dans la visite.
- **Vérifié.** 72 vérifications du parcours de démo ; pas de défilement parasite à 1 280, 1 730
  et 2 200 px.

## Phase 35 — Tiroir de source enrichi

- **Fait.** Résumé de la page dépliable, aperçu de la page avec navigation, « Voir le deck complet »
  et « Page de l'entreprise » ; les documents cités dans le chat ouvrent ce tiroir. Même chose dans
  la visite (aperçu rendu par pdf.js).
- **Vérifié.** 103 tests, parcours de démo à 72 vérifications.

## Phase 36 — Alignement sur Casian : mémoire, agents, questions, avis, preuve

- **Retiré.** Impact Article 9 (grille, référentiels, validations), suivi de portefeuille (reportings,
  mapping, alertes, synthèse LP, boards, nouvelles), score et avis de l'IA, thèse contraire, votes.
  Le portefeuille est une liste des participations (D74).
- **Mémoire du fonds.** Sociétés (dernier contact, dernière décision et motif, étiquettes, relance),
  fiche société (champs avec provenance, décisions, condition pour revoir, personnes, activité,
  notes, tâches, pièces), fiche personne (sociétés, qui la connaît, qui a travaillé avec elle),
  constellation des relations. « Déjà vu par le fonds » dans l'analyse (D75).
- **Agents et « À valider ».** Relance, refus, veille, tri, complétion ; interrupteurs, autonomie,
  limite par jour, « Tout arrêter ». Brouillons sur Aujourd'hui : Approuver, Modifier, Mettre de côté
  (D76).
- **Questions.** Ouvertes, envoyées, archivées ; origine, raison, importance, destinataire, ordre
  glissé ; plusieurs en un message ; réponse citée qui archive (D77).
- **Avis sur la décision**, une ligne sur la fiche du dossier (D78).
- **Bilan de preuve** par section du mémo ; **data room** en dossiers, provenance, quarantaine,
  sélection multiple (D79).
- **Boîte mail du fonds** dans Connecteurs et Journal (D80).
- **Vérifié.** `npm run check` : 100 tests, évaluations au vert, aucun secret. `npm run smoke` :
  80 vérifications sur base neuve, sans clé.

## Phase 37 — Portefeuille rétabli, paramètres, largeur de lecture

- **Portefeuille** : suivi complet rétabli (reportings, mapping, indicateurs, alertes, synthèse LP,
  boards, nouvelles), relié à la mémoire (D81).
- **Paramètres** : Connecteurs (boîte mail du fonds, analyse IA, agenda, CRM) et Journal (en
  phrases, filtres) ; l'entrée de la barre latérale disparaît (D82).
- **Mise en page** : alignée à gauche et en haut, bornée à 1 280 px, dealflow pleine largeur (D83).

## Phase 38 — Nettoyage

- Score caché, verdict, avis et thèse contraire retirés de bout en bout (D84). Code dupliqué
  regroupé, logique déplacée des actions vers les modules, commentaires et textes périmés corrigés,
  `VALUE.md`, `ROADMAP.md` et `DESIGN.md` remis à jour.

## Phase 39 — Messagerie enrichie

- Réactions, réponses citées, pièces jointes (dépôt ou glisser), bulles à droite pour soi ;
  modification et suppression par l'auteur (D85).
- `npm run check` : 106 tests ; `npm run smoke` : 89 vérifications sur base neuve, sans clé.

## Phase 40 — Accueil épuré

- Phrase centrée, trois chiffres, trois espaces de travail, ver en trait fin (D86). À valider et
  Priorités sur leurs pages. Barre latérale repliée et en surimpression sur mobile.
- `npm run smoke` : 90 vérifications sur base neuve, sans clé.

## Phase 41 — Worm Agents

- Page renommée « Worm Agents », marque dédiée, agents repliés sur une ligne et dépliables,
  encadré « exemple d'extension », « Demander un agent » et liste des agents demandés (D87).
- `npm run smoke` : 92 vérifications sur base neuve, sans clé.

## Phase 42 — Boîte de réception et mémoire

- Boîte de réception en deux volets : types d'email, ce que Worms a reconnu, geste proposé,
  confier, classer, ignorer l'expéditeur, cinq nouveaux emails d'exemple (D88).
- Mémoire : filtres en menu, export CSV et Excel validé, historique de la société, réunions
  annoncées (D89).
- `npm run check` : 117 tests. `npm run smoke` : 100 vérifications sur base neuve, sans clé.

## Phase 43 — Priorités lisibles

- Chaque priorité : étiquette de type, société, action, personne ou groupe qui la demande,
  échéance relative ; la case des tâches passe à droite (D90).
- Tiroir de source : le résumé de page a une hauteur fixe, l'aperçu du deck et ses flèches ne
  bougent plus d'une page à l'autre (application et visite).
- Thèse, « En quelques phrases » : espacement régulier, numéros sur la ligne de base des titres,
  champs à la hauteur de leur réponse. La visite reprend le nouveau format des priorités.
- `npm run check` : 117 tests. `npm run smoke` : 100 vérifications sur base neuve, sans clé.

## Phase 44 — Visite en ligne sur Netlify

- **Fait.** La visite autonome est publiée sur https://worms-demo.netlify.app (accès libre par le
  lien, non indexée). `netlify.toml` la reconstruit à chaque push sur `main` :
  `npm run artifact -- artifact/dist/index.html --page`. L'option `--page` écrit un document HTML
  complet (doctype, encodage, viewport) ; sans elle, le fragment destiné aux artefacts est inchangé.
  Titre de la page : « Worms ».
- **Vérifié.** `npm run check`, page construite avec `--page` ouverte dans un navigateur sur
  ordinateur et sur téléphone, sans erreur.

## Phase 45 — Repris de Casian : import en masse, décisions, notes, cloche, droits, data room

Comparaison avec Casian (V1 de Worms) faite le 20 novembre 2026 ; sept écarts comblés.

- **Logo** plus grand en haut de la barre latérale (application et visite).
- **Import en masse** (Dealflow, « Importer ») : jusqu'à 30 decks, un dossier par deck, nom et site lus
  dans chaque deck et vérifiables avant création, analyse lancée dans la foulée. Les sites seuls sont
  annoncés « À venir », dans l'import et à l'ajout d'une startup ; rien n'est simulé (D92).
- **Menu d'étape** : « À suivre… », « Reporter… », « Rejeter… ». Reporter pose une date « à revoir le »
  et un motif ; le dossier garde son étape, une pastille le dit, il revient dans les priorités ce
  jour-là. Onze motifs de rejet, plus un motif libre (D93).
- **Notes du dossier** dans un panneau latéral, rangées en dossiers (Appels, Lectures, Questions ou un
  nom libre) ; seule l'autrice ou l'auteur modifie sa note (D94).
- **Cloche de notifications** dans le bandeau : mentions, tâches et emails confiés, mouvements des
  dossiers suivis ; l'ouvrir marque tout comme lu (D95).
- **Équipe et droits** : invitation d'un membre par un partner (mot de passe provisoire affiché une
  fois), tableau des droits par rôle, quatre droits de décision réglables et appliqués par le serveur
  (D96).
- **Data room** : dépôt d'un dossier entier ou d'un ZIP, choix du dossier de rangement au dépôt ;
  Google Drive et lien « À venir » (D97).
- **Vérifié.** `npm run check` : 127 tests (10 nouveaux sur les décisions, les droits, les notes et
  les notifications). `npm run smoke` : 105 vérifications sur base neuve, sans clé, en build de
  production. Parcours contrôlés dans un navigateur : import de deux decks, report, à suivre, ZIP
  rangé en Finance, invitation puis refus d'un droit retiré ; thème sombre et largeur téléphone.

## Phase 46 — Boîte de réception, comme une messagerie

- **Fait.** La boîte reprend les habitudes d'une messagerie : liste à gauche (recherche, À traiter,
  Traités, Tous, filtre par type), email ouvert à droite sous une barre d'outils fixe (Classer,
  Répondre, Confier, ignorer l'expéditeur, précédent et suivant). La partie augmentée tient dans une
  carte « Proposition de Worms » : ce qu'est l'email, pourquoi Worms le pense, et un seul geste
  principal. Une action faite, l'email suivant s'ouvre ; j, k et e au clavier ; classer au survol
  d'une ligne. Ranger une pièce ne quitte plus la boîte. Même chose dans la visite (D98).
- **Messages et boîte de réception** occupent tout le cadre sous le bandeau, sans marge ni carte
  autour ; le titre et « Relever » passent en tête de la liste des emails. Même chose dans la visite.
- **Vérifié.** `npm run check` : 127 tests. `npm run smoke` : 107 vérifications sur base neuve, sans
  clé, en build de production. Boîte et messagerie contrôlées en clair, en sombre et à 390 px.

## Phase 47 — Nettoyage, débogage, vitesse

- **Retiré.** Deux anciennes adresses qui ne faisaient que rediriger (`/admin`, `/thesis`), trois
  exports jamais utilisés (`Meter`, `TODAY_KINDS`, `embeddingProvider`), un exemple de schéma qui
  citait encore le score de fit retiré en D74. Aucun import, variable ou paramètre inutilisé
  (compilation stricte) ; aucun `console.log` de débogage.
- **Plus rapide.**
  - Le cadre commun à toutes les pages lit ses données en parallèle et une seule fois (les véhicules
    étaient lus trois fois).
  - `listDeals` ne charge plus les analyses complètes de toutes les versions pour compter les points
    d'attention : seulement ceux de la dernière version.
  - Le compteur de la cloche ne résout plus le texte des messages.
  - Les constantes du dealflow passent dans `src/lib/stages.ts`, sans dépendance : Zod (115 ko)
    quitte le code envoyé au navigateur.
  - Réponse serveur moyenne : 85 → 64 ms pour une associate ; `/today` 398 → 262 ms ; JavaScript
    navigateur 1,5 → 1,3 Mo.
- **Vérifié.** Parcours automatique de toutes les pages atteignables avec trois rôles (160 pages
  associate, 160 partner, 26 invité) : aucune erreur JavaScript, console ou serveur, aucun lien
  cassé. `npm run check` : 127 tests. `npm run smoke` : 107 vérifications sur base neuve, sans clé,
  en build de production. Visite rejouée sans erreur.

## Phase 48 — Logo à antennes, thèse plus utile, agents de l'analyste

- **Logo.** Le ver à deux antennes remplace le ver à tête ronde partout : accueil, design system,
  favicon et fichiers de `public/brand` (`npm run logo`). Même chose dans la visite.
- **Thèse.** Une question « Dans quelles régions ? » rejoint le cadrage ; les zones retenues passent
  aux analyses. Les trois questions « En quelques phrases » deviennent celles qui aident à trier :
  à quoi reconnaît-on une société prête, ce qui fait passer à coup sûr, pourquoi une société
  choisirait le fonds (D100).
- **Agents.** Les cinq agents restent ; deux s'ajoutent pour l'analyste : préparer l'appel fondateur
  (questions ouvertes par importance et points d'attention, gardés en note « Appels ») et demander
  les pièces que l'étape attend. Liste rangée dans l'ordre du travail (D99).
- **Vérifié.** `npm run check` et `npm run smoke` sur base neuve ; visite reconstruite sans erreur.

## Phase 49 — Accueil : une recherche à la place du ver

- **Fait.** Le ver illustré quitte l'accueil (composant, animation et jeton de durée retirés). Entre
  le mot d'accueil et les trois chiffres, une recherche fine, en pilule, ouvre ses résultats juste en
  dessous : dossiers, decks et documents, véhicules, personnes, pages, actions, filtrés par les droits
  de la personne. C'est la même recherche que ⌘K ; elle trouve désormais chaque mot tapé, sans
  rapprochement approximatif. La recherche de la barre latérale reste, pour les autres pages (D101).
  Les trois tuiles chiffrées quittent l'accueil ; sous la recherche, trois boutons en pilule, icône
  dans la couleur de marque : Mes priorités (avec leur nombre), Dealflow, Portefeuille. Même chose
  dans la visite.

## Phase 50 — Worm Agents devient une vitrine

- **Fait.** Les brouillons des agents disparaissent : page À valider, moteur (relance, refus,
  veille, tri, complétion, appel, pièces), réglages, activité, limites, « Tout arrêter », table
  `agent_drafts` (migration 0023) et liens de la boîte de réception. La page Worm Agents présente ce
  qui viendra : sept agents et trois automatisations marqués « À venir », une carte « Et d'autres »,
  et les agents demandés par l'équipe, qui restent consignés sans rien exécuter (D102). Même chose
  dans la visite.
- **Vérifié.** `npm run check` et `npm run smoke` sur base neuve ; visite reconstruite sans erreur.

## Phase 51 — Worm Agents en une phrase

- **Fait.** La vitrine s'efface : plus de liste d'agents ni de demandes d'agents (formulaire, action,
  module, filtre « Agents » du journal, pastille Bêta). La page, centrée, porte le logo, la mention
  « À venir », le titre et une phrase : des agents intégrés à Worms, pour les analyses, les tâches
  récurrentes et le reste du quotidien (D103). Même chose dans la visite.
- **Vérifié.** `npm run check` et `npm run smoke` sur base neuve ; visite reconstruite sans erreur.

## Phase 52 — Interface en anglais

- **Fait.** La page Worm Agents passe à une phrase technique, sans mention « À venir ». L'interface
  existe en français et en anglais, dans l'application et dans la visite (D104) :
  - `scripts/i18n-extract.ts` relève les 2 700 textes d'interface du code (textes JSX, chaînes,
    gabarits devenus motifs à trous) ; `src/i18n/en.json` les traduit, glossaire du capital-risque
    à l'appui (deal, pass, IC memo, data room).
  - `src/lib/i18n.ts` traduit au rendu : textes et attributs lisibles, motifs à trous, dates et
    nombres réécrits à l'anglaise ; le contenu (analyses, documents, emails, noms) reste dans sa
    langue. Un motif court ne prend qu'un nom, un nombre ou un texte connu.
  - Le choix se fait dans le menu du compte (FR / EN), sur la page de connexion et dans le profil ;
    il est retenu par un cookie et dans les préférences. La recherche trouve dans les deux langues.
  - `npm run check` échoue si un texte d'interface n'a pas sa traduction (`npm run i18n:check`).
- **Vérifié.** `npm run check` (dont 6 tests du traducteur) ; `npm run smoke` sur base neuve, avec
  le passage en anglais et le retour au français ; 120 pages parcourues en anglais sans erreur
  d'hydratation ni d'exécution ; visite en anglais sans erreur.

## Phase 53 — Analyses du jeu d'exemple en anglais

- **Fait.** Ce que Worms a écrit dans le jeu d'exemple passe aussi en anglais : fiche, synthèse,
  mémo, points creusés, recoupement, questions-réponses et versions d'Oriel Carbon, descriptions
  des dossiers, fil des participations, rôles et conditions de la mémoire (`src/i18n/en-demo.json`,
  relevé par `npm run i18n`). Les passages cités, les extraits et titres des sources externes et
  les noms de documents restent en français : la traçabilité tient au texte d'origine (D105).
  En anglais, une réponse de la data room s'affiche entière, déjà traduite, et une question posée
  en anglais retrouve sa réponse précalculée. Même chose dans la visite.
- **Vérifié.** `npm run check` (la vérification couvre aussi le jeu d'exemple) ; `npm run smoke` sur
  base neuve ; parcours en anglais de l'application et de la visite sans erreur.

## Phase 54 — Exports en anglais

- **Fait.** Les exports sortent dans la langue de la personne qui les lance (`src/server/i18n.ts`,
  même dictionnaire et même traducteur que l'écran) : mémo IC en Word et en PDF, synthèse LP, demande
  de données, export de la mémoire en CSV ou Excel. Titres, mention de validation, sections, blocs,
  en-têtes, valeurs, dates, trimestres (Q3 2026), unités (FTE) et noms de fichiers
  (`IC_memo_oriel_v2.pdf`). Dans la liste des sources, le passage cité reste dans la langue du
  document. Les textes de `doc.text()` du PDF échappaient au relevé : ils passent désormais par la
  traduction et sont relevés.
- **Vérifié.** Un test lit le mémo Word produit en anglais ; mémo, synthèse LP et demande de données
  téléchargés en anglais depuis l'application après validation ; `npm run check` et `npm run smoke`.

## Changements de cap en cours de route

1. **Les documents de démonstration seront fournis par l'utilisateur.** La rédaction de quatre
   sociétés fictives a été arrêtée. Un seul jeu d'exemple est livré ; le dossier `materials/`
   et deux commandes accueillent les vôtres.
2. **Les analyses passent par des pré-prompts et des gabarits, le modèle se branche plus tard.**
   C'était l'architecture en place ; elle est maintenant visible dans l'écran « Gabarits et journal ».

## Vérifications

| Vérification | Résultat |
|---|---|
| Types (`npm run typecheck`) | aucune erreur |
| Tests (`npm test`) | 58 sur 58 |
| Parcours de démo dans un navigateur (`npm run smoke`) | 49 sur 49, en build de production. La version précédente (30 sur 30) avait aussi été vérifiée sous Docker ; l'image n'a pas été reconstruite depuis |
| Scan de secrets (`npm run secrets:scan`) | aucun, sur les fichiers suivis et tout l'historique |
| Build de production | réussi, sans avertissement |

### Scores des évaluations (`npm run evals`, 18 novembre 2026, sans modèle)

| Module | Mesure | Score | Cible |
|---|---|---|---|
| 6.1 Screening | Champs de fiche remplis correctement | 100 % (20 sur 20) | 90 % |
| 6.1 Screening | Champs chiffrés adossés à une source vérifiée | 100 % | 100 % |
| 6.1 Screening | Critères de score cliquables vers leur source | 100 % | 100 % |
| 6.1 Screening | Red flags du deal piège détectés et sourcés | 100 % (6 sur 6) | 100 % |
| 6.2 Impact | Lignes de référentiel présentes | 100 % (21 sur 21) | 100 % |
| 6.2 Impact | Lignes « documenté » adossées à une source vérifiée | 100 % | 100 % |
| 6.3 Mémo | Blocs chiffrés tracés vers une source | 100 % | 100 % |
| 6.3 Mémo | Section risques non vide | 100 % | 100 % |
| Traçabilité | Citations retrouvées mot pour mot | 100 % (108 sur 108) | 100 % |
| 6.4 Q&A | Recherche hybride : passage attendu dans les 6 premiers | 100 % (29 sur 29) | 85 % |
| 6.4 Q&A | Réponses correctes et sourcées | 100 % (33 sur 33) | 85 % |
| 6.4 Q&A | Questions sans réponse : aucune réponse inventée | 100 % (4 sur 4) | 100 % |
| 6.4 Q&A | Mode extractif : abstention sur les questions sans réponse | 75 % (3 sur 4) | indicatif |
| 6.5 Portefeuille | Mapping de libellés correct, par règles | 100 % (20 sur 20) | 90 % |
| 6.5 Portefeuille | Nouveau reporting d'une société déjà mappée intégré sans intervention | 100 % | 100 % |

**Comment lire ces scores.** Ils sont mesurés sans modèle. Pour le screening, l'impact, le mémo
et les réponses du Q&A, les sorties viennent du cache du jeu d'exemple : un score de 100 % dit
que le contrôle des citations, la traçabilité et l'abstention fonctionnent, pas qu'un modèle
atteint ce niveau. Deux mesures ne dépendent d'aucun cache : la recherche hybride (29 sur 29) et
le mapping par règles (16 sur 16), toutes deux sur un jeu d'une seule société, donc à confirmer
sur d'autres. La ligne à 75 % est le cas d'une question inconnue posée sans modèle : dans un cas
sur quatre, un passage voisin est montré (étiqueté comme passage, pas comme réponse).

## Définition de terminé

- [x] **`docker compose up` lance l'application depuis un clone propre.** Vérifié sur un clone
  neuf, avec le vrai Postgres et pgvector : migrations, seed, 30 vérifications du parcours.
  Réserve : dans le bac à sable de construction, il a fallu injecter le proxy réseau au build ;
  le Dockerfile livré n'en contient rien.
- [x] **Sans clé API, le parcours de `DEMO.md` fonctionne.** Testé automatiquement.
- [ ] **Avec une clé API, le screening d'un nouveau deck fonctionne de bout en bout.** Non
  vérifié avec une vraie clé : aucune n'était disponible. Vérifié contre un faux serveur qui
  parle le protocole de l'API. À confirmer au premier branchement.
- [x] **Modules 6.1 à 6.5 : critères d'acceptation remplis sur le jeu d'exemple** ; 6.6 à 6.8
  présents et utilisables. Réserve : un seul jeu d'exemple au lieu de cinq, et pas de mesure
  avec un vrai modèle.
- [x] **Tests au vert, évaluations lancées, scores consignés** ci-dessus.
- [x] **Aucun secret dans le repo.** Par un scanner maison, gitleaks n'étant pas téléchargeable ici.
- [x] **Design conforme à `DESIGN.md`, revue finale faite et corrigée.**
- [x] **Livrables de la section 10 présents.** Réserve : un jeu d'exemple au lieu de cinq
  sociétés, suite à la consigne reçue en cours de route.

## Résumé final

### Ce qui est livré

Une application qui tourne en une commande, avec ou sans Docker, avec ou sans clé. Sur le jeu
d'exemple, elle déroule tout le cycle : un deck arrive, il est lu, confronté à sa data room et à
des sources externes, résumé dans un mémo qui ouvre sur les risques et dit, section par section, ce
qui est prouvé ; l'équipe pose ses questions, donne son avis et décide ; une participation est
suivie trimestre après trimestre. La mémoire du fonds garde
chaque décision, la condition pour revoir une société et sa relance ; des agents préparent les
messages et attendent une personne. Quatre
règles tiennent partout : source au passage près, validation humaine avant tout export,
cloisonnement par deal, journal de chaque génération.

Depuis les retours : les pièces entrent par la boîte mail, les notes de réunion se versent au
dossier, et l'interface montre l'essentiel en gardant le détail à un geste.

Autour : huit pré-prompts versionnés et leurs gabarits, 100 tests, les mesures d'évaluation, un
test de parcours de 80 vérifications, les documents de projet, un logo et un design system.

### Limites connues

1. **Aucun appel réel au modèle.** Le chemin connecté est testé contre un simulateur. La qualité
   des analyses produites par un vrai modèle n'est pas mesurée.
2. **Un seul jeu d'exemple**, rédigé à la main et vérifié par programme. Vos dossiers sont à
   déposer dans `materials/`.
3. **Sans modèle, Worms ne rédige rien de nouveau** : il indexe, cherche, cite, et attend.
4. **Recherche par défaut surtout lexicale**, mesurée sur une seule société.
5. **Recoupement externe réel non testé** ; les sources de l'exemple sont fictives.
6. **Agents sans planificateur** : ils passent au chargement d'Aujourd'hui ou d'Agents, au plus une
   fois par heure ; la complétion sans modèle est lexicale.
7. **Benchmark sans accès direct aux sites** ; Casian parcouru le 19 novembre 2026.
8. **Un seul serveur**, pas de reconnaissance de caractères pour les PDF scannés.
9. **Relève IMAP non testée contre une vraie boîte** ; la boîte du fonds se configure, la connexion
   OAuth à Gmail ou Outlook reste à faire.
10. **Réunions** : saisie manuelle seulement.
11. **Couleur de marque approchée.**

### Les trois améliorations prioritaires

1. **Brancher une clé et mesurer.** Lancer `npm run evals -- --live`, analyser un vrai deck,
   compter les citations non vérifiées. C'est la seule façon de savoir ce que vaut le produit
   au-delà de sa tuyauterie, et le premier réglage des pré-prompts en dépend.
2. **Apporter trois à cinq dossiers dans `materials/`**, dont un refusé avec sa condition pour
   revoir, puis `npm run demo:record`. La mémoire, les agents et la démo prennent alors tout leur sens.
3. **Activer des embeddings sémantiques et le reclassement par le modèle**, puis remesurer la
   recherche sur plusieurs data rooms : c'est ce qui fera tenir le Q&A sur des questions formulées
   loin du texte des documents.
