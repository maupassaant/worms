> **Archive, in French.** Written during the first build of Worms (November 2026) and kept as written. Current documentation is in English in [`docs/`](..).

# Décisions

Chaque entrée : la décision, ce qui a été écarté, pourquoi. Les notions techniques sont
expliquées quand elles ne vont pas de soi.

## Cadrage

**D1. Les pitch decks et documents de démonstration sont fournis par l'utilisateur.**
Consigne reçue en cours de route. J'ai arrêté la rédaction des quatre autres sociétés fictives
et gardé un seul jeu d'exemple, Oriel Carbon (le deal piège), qui était déjà écrit et sert de
banc d'essai aux tests et aux évaluations. Vos dossiers se déposent dans `materials/` ; `npm run
materials` les ingère, `npm run demo:record` fige leurs analyses pour la démo sans clé.
Conséquence assumée : le pipeline livré contient un deal, pas cinq.

**D2. Les analyses passent par des pré-prompts et des gabarits de rendu, le modèle est un connecteur.**
Vision validée en cours de route, et déjà celle de l'architecture. Un « pré-prompt » est la
consigne écrite pour le fonds (`prompts/*.md`) ; un « gabarit de rendu » est la forme exacte que
la réponse doit prendre (un schéma, `src/lib/schemas.ts`) : le modèle ne peut rendre que cette
forme. Brancher Opus plus tard se fait par une variable d'environnement.

**D3. Aucune clé API n'était disponible pendant la construction.**
Le chemin « modèle connecté » est donc testé contre un faux serveur qui parle le protocole de
l'API Anthropic (`tests/live.test.ts`) : envoi du deck, sorties structurées, contrôle des
citations, versions, coûts. Ce test prouve la tuyauterie, pas la qualité des réponses d'un vrai
modèle. Le premier lancement avec une vraie clé reste à faire de votre côté.

**D4. Les sorties du jeu d'exemple ont été rédigées à la main, puis vérifiées par programme.**
Conséquence de D3. `npm run demo:build` génère les fichiers, les relit, et refuse toute citation
qui n'existe pas mot pour mot dans le document. Le cache ne peut donc pas contenir de source fausse,
mais il reflète ce qu'un bon analyste écrirait, pas ce qu'un modèle a produit.

## Architecture

**D5. Une seule application Next.js, pas de service séparé.**
Écarté : un back-end Python à part. Raison : un seul langage, un seul déploiement, des types
partagés entre l'interface et les schémas de sortie. Les traitements longs tournent en tâches de
fond dans le même processus (table `jobs`), sans file externe à opérer. Limite : un seul serveur ;
pour plusieurs instances il faudra une vraie file (voir `ROADMAP.md`).

**D6. Postgres + pgvector, avec un Postgres embarqué quand Docker n'est pas là.**
pgvector est l'extension qui permet à Postgres de stocker des vecteurs et de chercher les plus
proches. PGlite est un Postgres compilé pour tourner dans Node, sans installation. Les deux
partagent le schéma et les migrations. Raison : `docker compose up` pour un déploiement réaliste,
`npm run dev` pour une démo sur un portable sans Docker. Les deux chemins sont testés.

**D7. Les données de travail vivent hors du projet (`~/.worms`).**
Le serveur de développement surveille le dossier du projet : y écrire la base le faisait se
recharger en boucle. `docker compose` utilise un volume. `npm run reset` vide tout.

**D8. Stockage des fichiers sur disque, derrière une interface à deux méthodes.**
Écarté pour la V1 : un stockage objet (S3). L'interface (`put`, `get`) permet de le brancher
sans toucher au reste.

**D9. Authentification maison par cookie signé.**
Écarté : une bibliothèque d'authentification. Le besoin se limite à des comptes locaux par rôle
et au cloisonnement par deal ; un cookie signé (HMAC) et des mots de passe hachés (scrypt)
suffisent. En production : SSO de l'entreprise.

## IA et recherche

**D10. Deux modèles : `claude-opus-5-5` pour le raisonnement, `claude-haiku-5-5` pour le reste.**
Opus : screening, impact, mémo, contradicteur, Q&A, recoupement. Haiku : mapping de reportings,
reclassement de passages, explication de changement. Modifiable par `WORMS_MODEL_SMART` et
`WORMS_MODEL_FAST`.

**D11. Citations vérifiées par le serveur plutôt que par la fonction « citations » de l'API.**
L'API Anthropic sait citer ses sources, mais pas en même temps que les sorties structurées.
J'ai choisi les sorties structurées (indispensables pour remplir une fiche ou une grille) et
ajouté un contrôle maison : le modèle rend document, page et passage ; le serveur vérifie que le
passage existe. C'est plus strict : une citation approximative est signalée, pas acceptée.

**D12. Le deck est envoyé au modèle en PDF, en plus de son texte.**
Le modèle lit ainsi les graphiques et les chiffres incrustés dans des images (lecture
« multimodale »). Une donnée lue dans une image ne peut pas être vérifiée mot pour mot : elle est
marquée « lecture visuelle, à contrôler ».

**D13. Prompt caching sur le contexte documentaire.**
Le « prompt caching » évite de refacturer plein tarif un même long contexte envoyé plusieurs
fois. Les documents du deal sont placés en tête de chaque appel et marqués comme réutilisables :
screening, impact, mémo et contradicteur partagent ce préfixe.

**D14. Vecteurs locaux par défaut, Voyage en option.**
Anthropic ne fournit pas de modèle d'embedding (la transformation d'un texte en vecteur). Par
défaut, Worms calcule des vecteurs par hachage de mots et de fragments de mots : aucun réseau,
aucun téléchargement, démo garantie. Ce n'est pas de la sémantique profonde ; la précision vient
surtout du BM25 (recherche par mots, pondérée par leur rareté). Avec `VOYAGE_API_KEY`, des
embeddings sémantiques prennent le relais. Mesure sur le jeu d'exemple : le passage attendu est
dans les six premiers pour 26 questions sur 26.

**D15. Pas de repli automatique vers un autre modèle en cas de refus.**
L'API propose un mécanisme de repli côté serveur. Je ne l'ai pas activé faute de pouvoir le
tester sans clé. Un refus est traité comme une erreur lisible. À activer lors du premier
branchement réel.

**D16. Sans modèle, Worms ne rédige rien d'inconnu.**
Une question qui n'est pas dans le jeu d'exemple reçoit les passages les plus proches, présentés
comme des passages, ou « l'information n'est pas dans la data room ». Un document inconnu est
indexé et interrogeable ; son analyse attend le connecteur. Aucune réponse générique n'est simulée.

**D17. Le jeu d'exemple reste sur son cache même avec une clé.**
Reproductible et gratuit. La clé sert aux nouveaux documents et à la régénération d'une section.

## Produit

**D18. Le score de fit est recalculé à l'affichage.**
Les notes par critère sont stockées, les pondérations appliquées au moment d'afficher. Changer
la thèse reclasse tout le pipeline sans rappeler le modèle.

**D19. Le mémo ouvre sur les risques.**
La demande plaçait les risques en tête de lecture. L'ordre des sections le garantit, et une
analyse dont la section risques est vide est rejetée.

**D20. Un bloc de mémo réécrit à la main perd ses sources.**
S'il contient un chiffre, il est affiché « non vérifiée » : la règle de traçabilité s'applique
aussi aux humains. Toute modification annule la validation pour export.

**D21. Tout export exige une validation explicite, vérifiée côté serveur.**
Le bouton d'export n'apparaît qu'après validation, et la route répond 403 sans elle. Une
nouvelle version de l'analyse demande une nouvelle validation.

**D22. Mapping de reportings par règles d'abord, modèle ensuite.**
Des règles simples (synonymes, unités) proposent le mapping sans modèle ; le modèle rapide
affine quand il est connecté. Dans tous les cas un humain valide, et la validation est mémorisée
par société et par libellé.

**D23. Sans modèle, la synthèse LP est composée par gabarit.**
Phrases construites ligne à ligne depuis les indicateurs intégrés et les alertes, chacune
reliée à sa ligne de reporting. L'interface dit clairement qu'aucun modèle n'a rédigé.

**D24. Les sources externes du jeu d'exemple sont fictives et affichées comme telles.**
Elles s'ouvrent dans Worms avec la mention « source fictive de démonstration ». Avec un modèle
connecté, le recoupement utilise la recherche web du modèle et cite les pages consultées.

**D25. Référentiels réglementaires en données versionnées.**
PAI, DNSH et extrait de taxonomie sont des fichiers JSON (`referentials/`), transmis au modèle
avec leur version. Ce sont des résumés rédigés pour la démonstration : à faire valider par un
responsable impact avant tout usage réglementaire.

## Design

**D26. Animations en CSS et View Transitions, sans bibliothèque d'animation.**
Écarté : Framer Motion. Les besoins (entrées, survols, squelettes, transitions de page) tiennent
en CSS, pilotés par les tokens de durée, et respectent `prefers-reduced-motion`.

**D27. Geist plutôt qu'Inter.**
La police est embarquée dans le paquet : aucun appel réseau au build, rendu identique hors ligne.

**D28. Deux verts.**
`--green` pour les marques (pastilles, anneaux, focus), invariant entre thèmes. `--green-ink`
pour le texte vert, plus foncé en clair et plus clair en sombre, pour tenir le contraste AA.

## Retours après la première livraison

**D29. Les decks entrent par l'email, comme dans un CRM relationnel.**
Worms relève une boîte (IMAP), garde les pièces jointes lisibles, propose le dossier de
rattachement et attend qu'un membre de l'équipe mette l'email dans la boucle. IMAP est le
protocole standard de lecture d'une boîte mail : il fonctionne avec la plupart des messageries
au moyen d'un « mot de passe d'application ». Écarté pour l'instant : la connexion OAuth à Gmail
ou Outlook, plus propre mais qui demande d'enregistrer une application auprès de Google ou de
Microsoft. La relève IMAP n'a pas pu être testée contre une vraie boîte ; la lecture des emails,
la proposition de rattachement et la mise dans la boucle sont testées sur des emails d'exemple.

**D30. La mise dans la boucle reste un geste humain.**
Un email peut contenir autre chose qu'un deck. Worms propose, l'équipe confirme d'un clic. Un
email sans pièce jointe exploitable est classé sans suite, sans rien demander.

**D31. Réunions : une carapace honnête.**
Ce qui marche : une note saisie dans un dossier est indexée et citée comme une source. Ce qui
n'existe pas : la relève automatique des comptes rendus. Le contrat que devra remplir un
fournisseur est écrit (`src/server/connectors/meetings.ts`), aucun n'est implémenté, et l'écran
des connecteurs le dit.

**D32. Sources au survol, détail replié.**
Les pastilles de source permanentes chargeaient chaque écran. La marque de source apparaît
maintenant au survol de l'affirmation ; la place est réservée, donc rien ne bouge. Deux
exceptions restent visibles, parce que ce sont des alertes : citation non vérifiée, chiffre sans
source. Dans un bloc qu'on a déplié, les sources sont visibles : on a demandé le détail.

**D33. Couleur de marque séparée du sens.**
Le token `--brand` ne sert qu'à l'identité (logo, repère actif), jamais au sens : une couleur de
marque proche de la couleur de risque ne doit jamais être lue comme un risque. Sa valeur se règle
par fonds (voir D106).

**D34. Courbes lissées sans dépassement.**
Interpolation cubique monotone : la courbe passe par chaque mesure et ne crée ni creux ni bosse
entre deux trimestres. Sur des séries presque linéaires, elle reste proche d'une droite : c'est
la donnée, et je n'ai pas ajouté d'ondulation décorative.

**D35. Chasse au gras : aucune consigne d'utilisation à l'écran.**
Toutes les phrases qui expliquaient un geste ou paraphrasaient un titre ont été retirées. Restent
les données, les alertes et les libellés de boutons. Les précisions utiles mais secondaires (mode
de fonctionnement, raison d'une proposition de mapping) passent en infobulle. Contrepartie
assumée : un nouvel utilisateur découvre les sources au survol en explorant, pas en lisant.

**D36. Fond en blanc cassé clair.**
Après un essai en gris mat, retour à un blanc cassé, plus blanc que le premier (`#f8f7f4`).

**D37. Mode aperçu pour visiter le site à distance.**
`npm run preview` lance le site en production, connecte d'office le compte Associate
(`WORMS_AUTOLOGIN`) et place devant un relais qui aligne l'en-tête Origin sur l'hôte. Raison : un
volet d'aperçu embarque le site depuis un autre domaine, où le cookie de session et la
vérification d'origine des actions peuvent être bloqués. Ce mode contourne l'authentification :
il est réservé à la démonstration, désactivé par défaut et signalé au démarrage.

**D38. Une visite autonome, publiée comme artefact.**
Un artefact ne peut faire tourner ni serveur ni base. `npm run artifact` produit donc une réplique
en une seule page : le CSS est compilé à partir des vrais tokens, les classes sont celles de
l'application, et les données du jeu d'exemple sont embarquées (analyses, texte des pages citées,
emails, reportings). Les actions modifient un état en mémoire, perdu au rechargement. Ce n'est
pas l'application : pas de dépôt de fichier, pas d'export, pas de modèle, un seul compte. Elle
sert à parcourir et à montrer, et doit être reconstruite quand l'interface change.

**D39. « Aujourd'hui » est une vue calculée, pas une liste de tâches de plus.**
Demandé à partir d'une capture d'un écran de type « bureau ». Plutôt qu'un gestionnaire de
priorités à tenir à jour, l'écran lit l'état des dossiers : ce qui est en attente apparaît, ce
qui est fait disparaît. Seules les tâches se créent à la main. « Moi » applique une répartition
par rôle (impact : grille ; partner : mémo ; analyste et associate : emails et reportings) qui
est une hypothèse de départ, à ajuster avec l'équipe.

**D40. Le site s'organise autour du dealflow, et le dossier devient un entonnoir.**
Demandé : une page de type CRM qui centralise les dossiers par étape, et une fiche de dossier
plus simple. L'ancienne liste « Pipeline » devient « Dealflow » : un tableau à cinq colonnes
(deck reçu, premier call, due diligence, dernière phase, investi) où une carte se glisse d'une
étape à l'autre, plus une vue liste et la base des rejets. Le nom « Dealflow » est celui que
l'équipe emploie déjà à l'oral. La fiche d'un dossier suit la même logique : un deck reçu n'a que
deux onglets (aperçu, documents) ; les questions et l'équipe arrivent au premier call, le
recoupement et l'impact en due diligence, le mémo en dernière phase. Les écrans restent
accessibles par leur adresse : on masque ce qui n'est pas utile à l'étape, on n'interdit rien.

**D41. L'aperçu répond à une seule question : rejeter ou creuser.**
L'ancien écran « Screening » montrait ce que l'outil savait produire (red flags, score par
critère) avant ce qu'un analyste cherche. L'aperçu donne d'abord : ce que fait la société, sa
thèse, son marché, sa technologie et son moat, ce qui la distingue, et cinq chiffres. Quatre
champs ont été ajoutés à la fiche de screening pour cela (thèse, marché, moat, différenciation) ;
le pré-prompt passe en version 2 et leur interdit tout jugement : seulement ce que les documents
établissent, « aucune barrière décrite » sinon. Pour creuser : le deck à un clic, et une question
posée en un mot (Équipe, Clients, Concurrents, Levées) dont la réponse arrive sur place, sourcée.
Points d'attention, score et fiche complète restent là, repliés.

**D42. Le tri d'un deck est un geste, et un rejet n'est jamais perdu.**
À la réception : rejeter ou continuer, depuis la carte ou depuis la fiche. Rejeter demande un
motif (six propositions, ou un texte libre) : sans motif, la base des rejets ne sert à rien six
mois plus tard. Le dossier rejeté garde son motif, son auteur, sa date et son parcours, et se
rouvre d'un clic. Continuer fait passer le dossier en premier call et staffe la personne qui a
décidé.

**D43. Pas de discussion avant le premier call ; ensuite, elle est réservée à l'équipe staffée.**
Demandé explicitement : pas de canal de discussion sur un deck qu'on n'a pas retenu. Le staffing
et la discussion s'ouvrent quand le dossier passe le tri. Seules les personnes staffées
écrivent ; les autres membres de l'équipe d'investissement lisent et peuvent rejoindre le
dossier. Un message peut viser un chiffre de la fiche, un point d'attention, une ligne d'impact
ou une section du mémo : la référence s'affiche avec sa valeur du moment et renvoie à l'écran
concerné. Les commentaires de l'ancien onglet « Comité » sont devenus les premiers messages de
ce fil. Les nouveaux messages arrivent par une relève toutes les douze secondes : suffisant pour
une équipe de quelques personnes, à remplacer par une connexion continue si l'usage le demande.

**D44. Le parcours d'un dossier se dessine comme un ver.**
Un anneau par étape franchie, long comme le temps passé ; la tête, marquée du rappel de marque,
est l'étape en cours ; les étapes à venir sont des points creux. Sur la fiche, cliquer un anneau
change l'étape. Sur le tableau, un ver long signale un dossier qui s'attarde, sans chiffre à
lire. Les durées sont tirées du journal d'audit (chaque changement d'étape y est consigné) : pas
de table supplémentaire.

**D45. Des fiches de dealflow d'exemple, sans document.**
Un tableau à une seule carte ne montre rien. Sept sociétés fictives (`demo/pipeline.ts`)
peuplent les étapes et la base des rejets : un nom, une phrase, un tour, une origine, un parcours
daté, une équipe. Elles n'ont ni deck ni analyse, et leur fiche le dit (« Aucun document dans ce
dossier »). Le dossier complet reste Oriel. `WORMS_SEED_PIPELINE=0` les désactive.

**D46. Fond : blanc cassé.**
Troisième réglage du fond, à la demande : crème, puis gris mat, puis blanc cassé clair, jugé
trop blanc. Le fond est maintenant un ivoire mat (`#f5f2ea`) et les cartes sont plus claires que
la page, comme du papier posé dessus. Le gris de texte secondaire a été foncé d'un cran pour
garder un contraste d'au moins 4,5 sur toutes les surfaces. Une seule ligne à changer dans
`src/styles/tokens.css`.

**D47. Fond blanc, finitions dans la couleur de marque, IBM Plex.**
À la demande : fond blanc pur, plus de rouge de marque, une police plus sobre que Geist, jugée
commune aux sites générés. Le fond passe à `#ffffff`, les gris perdent leur teinte chaude. Le
rouge sort du seul rôle d'identité pour des finitions : filet en haut de l'écran, action
« Déposer un deck » en aplat, icône active, filet sous les titres de page, survol des boutons
principaux et des cartes, chevron ouvert, soulignés. Il ne porte toujours aucun sens : un risque
reste en brique, un état validé en vert. Deux tokens ajoutés : `--brand-solid` (aplat sous texte
blanc, AA) et `--brand-line` (bordure au survol). Police : IBM Plex Sans et Mono, dessinées pour
l'ingénierie et les tableaux de bord, embarquées via `@fontsource` (aucun appel réseau au build,
comme D27). Écartées : Inter (même reproche que Geist), Barlow (trop étroite en petit corps).
Les documents fictifs du jeu d'exemple et le mémo PDF gardent Geist : ce ne sont pas des écrans.

**D48. Le portefeuille montre des sociétés, pas des chiffres.**
À la demande : l'onglet Portefeuille liste les sociétés (logo, activité, prochain board, dernière
nouvelle) ; la page d'une société s'ouvre sur son prochain board (date, lieu, ordre du jour) et
son fil de nouvelles. Le reporting chiffré, les alertes, la synthèse LP et le mapping restent,
repliés ; le bloc s'ouvre seul s'il y a une alerte ou un mapping à valider. Les indicateurs SFDR
du fonds sont repliés en bas de la liste.
Le fil a deux origines. Des entrées saisies (`company_events` : board, financement, équipe,
clients, produit, réglementaire, presse) qui disent d'où elles viennent ; sans origine donnée,
la source est la personne qui saisit. Et des entrées tirées du dossier : reportings reçus, notes
de réunion, emails rattachés, sources externes (presse, registre, communiqués). Aucune nouvelle
n'est rédigée par un modèle. Écarté pour l'instant : la veille automatique (alertes de presse,
registres) ; elle se branchera comme un connecteur, sur la même table.
Un board dans les quatorze jours apparaît dans Aujourd'hui (associate et partner).

**D49. Une place pour le logo partout où une société est nommée.**
`deals.logo_url` et le composant `CompanyLogo` : dealflow (tableau, liste, rejets), fiche,
portefeuille, Aujourd'hui, boîte de réception, palette. Sans logo, un monogramme tient la même
place, pour que rien ne bouge le jour où le logo arrive. Aucun logo n'est encore récupéré : les
sociétés d'exemple sont fictives et le site d'une vraie société n'est pas appelé sans décision.

**D50. La thèse se règle par questions, et ses réglages sont des données.**
À la demande : curseurs (taille du tour, séries, ARR minimal), choix (lead ou co-lead, secteurs),
réponses en phrases. Les valeurs de départ et les questions sont dans `config/thesis.json` ; les
réglages du fonds sont enregistrés en base (`settings`, clé `thesis.profile`). Les définitions des
critères du score citent ces réglages par des marqueurs (`{stages}`, `{ticketMin}`…) au lieu de
valeurs écrites en dur, et le texte passé aux analyses (`thesisText`) reprend tour, séries, rôle,
secteurs et réponses. Le pré-prompt n'a pas changé : sa version reste la même. Les analyses du jeu
d'exemple étant précalculées, un réglage ne change que les analyses faites avec un modèle connecté ;
les pondérations, elles, reclassent tout de suite.

**D51. « Fonds » regroupe la thèse, l'équipe et les référentiels.**
L'entrée « Thèse » devient « Fonds » (`/fund`, l'ancienne adresse redirige). Même trame que
« Aujourd'hui » : deux chiffres (participations, dossiers en cours), un bandeau qui résume la thèse
enregistrée, trois onglets.

**D52. « Aujourd'hui » reprend la disposition de l'écran de référence.**
À la demande, cette fois au plus près de la disposition fournie, adaptée aux tokens Worms : le
bouton violet devient l'action rouge de marque, les filtres sont « Mes priorités / Équipe », le
dossier et une recherche, appliqués sans recharger la page. La phrase d'aide de l'état vide de la
référence (« modifiez les filtres… ») n'est pas reprise : pas de mode d'emploi à l'écran.

**D53. Le deck entre avec la startup, et la fiche se remplit à partir du deck.**
« Déposer un deck » devient « Ajouter une startup », sur le modèle d'un parcours de référence
fourni. Les pièces viennent d'abord ; le deck est repéré (par son nom, sinon le premier PDF ou
PowerPoint) et lu avant toute création (`/api/upload/peek`, rien n'est enregistré). Nom, site,
activité, secteur, ville, tour et montant sont pré-remplis par des règles simples
(`src/lib/intake.ts`), chacun avec la page où il a été lu ; un champ saisi n'est jamais écrasé.
Le montant n'est lu que sur une ligne qui parle de levée ou de tour, pour ne pas prendre un
chiffre d'affaires pour un tour. Pas de modèle à cette étape : sans indice dans le texte, le champ
reste vide.

**D54. L'analyse se lance à la demande ; le deck se lit dans le dossier.**
Créer le dossier n'analyse plus rien : les pièces sont indexées, et la page du dossier propose
« Lancer l'analyse ». Sans modèle connecté, l'analyse s'arrête proprement et le dit ; les decks du
jeu d'exemple restent analysés depuis le précalculé. Le deck s'affiche dans la page : lecteur PDF
du navigateur dans l'application, pdf.js chargé depuis cdnjs dans la visite autonome, avec le
texte des pages en repli. L'en-tête du dossier gagne l'étape en menu, les responsables (le
staffing), la source, le site, le fonds et la prochaine décision ; les onglets des étapes à venir
se voient, verrouillés.

**D55. Une messagerie interne, distincte de la discussion d'un dossier.**
À la demande, sur le modèle d'un outil de référence : canal « Général » (toute l'équipe), messages
privés (le même fil si la paire existe déjà), groupes nommés. Une mention `@Prénom Nom` est
retrouvée parmi les membres de la conversation, jamais devinée ; une mention non lue apparaît dans
Aujourd'hui. Relève périodique (5 s), comme la discussion d'un dossier. La discussion d'un dossier
reste réservée aux personnes staffées et passe toujours par `postMessage` ; la messagerie ne lit
aucun dossier. Le compte invité n'y a pas accès.

**D56. L'analyse initiale devient une synthèse structurée, avec sa propre tâche.**
Sur le modèle d'un rendu fourni : l'avis (deux phrases) et la date des chiffres, ce qui ferait
changer l'avis, quand revoir le dossier, cinq notes (traction, marché, équipe, produit, potentiel
VC) chacune « vérifiée » ou « déclarée », les chiffres clés, les écarts entre le deck et les
sources, les fondateurs, le modèle économique, la traction, l'equity story, la concurrence, le
marché et le capital, les risques, les questions pour l'appel. Nouvelle tâche `brief`
(`prompts/brief.md` v1, schéma `BriefOut`), lancée après le recoupement, non bloquante. Chaque
élément chiffré porte des passages contrôlés (`makeResolver`) ou des sources publiques numérotées.
Une note n'est « vérifiée » que si une source indépendante du deck la confirme. Dans le jeu
d'exemple, la synthèse d'Oriel est écrite pour chaque variante et contrôlée au build : citation
introuvable ou élément sans source font échouer `demo:build`. Les sources publiques ajoutées
(dirigeants, concurrents, étude de marché, levées) sont fictives et le disent ; le fil de nouvelles
du portefeuille ne reprend que celles qui parlent de la société. Pas encore fait : l'export du
one-pager (il passera par `requireApproval`).

**D57. Retour à Geist.**
À la demande, l'essai d'IBM Plex (D47) est abandonné : l'interface revient à Geist, embarquée
(paquet `geist`). Fond blanc et finitions rouges de D47 inchangés.

**D58. Worms distingue les véhicules du fonds.**
Une société de gestion gère plusieurs stratégies (par exemple amorçage, croissance, une zone
géographique, impact), chacune avec des fonds successifs. Un même programme peut être porté par plusieurs
véhicules : un véhicule principal (FPCI en France), un véhicule parallèle (SCSp au Luxembourg)
qui investit pari passu au prorata des engagements, des SPV de co-investissement pour un seul
dossier. Les feeders, qui investissent dans un fonds maître, sont prévus dans le modèle.
Worms les garde distincts : chaque véhicule a sa forme juridique, sa domiciliation, son
millésime, son statut, ses conditions (frais, carried, hurdle, durée), son mandat (stades,
ticket, limite par société, géographies, réserves), son déploiement et ses participations. Un
dossier a un véhicule pressenti, contrôlé contre son mandat (stade, géographie, période
d'investissement) ; un ticket est réparti entre principal et parallèle au prorata. Les véhicules
sont des données versionnées (`config/vehicles.json`). Noms, tailles et millésimes des fonds
d'exemple sont fictifs ; formes juridiques, conditions, mandats,
découpage principal/parallèle, SPV et allocations sont des données de démonstration, signalées
« démo » à l'écran, à remplacer par les règlements. Les participations d'exemple sont datées de
2026 pour être cohérentes avec le millésime du véhicule d'exemple Impact Fund I.

**D59. Le logo d'une société est pris sur son propre site et conservé par Worms.**
À la création d'un dossier qui a un site, Worms lit la page d'accueil et retient les images
qu'elle déclare comme son identité : icône Apple (carrée, 180 px en général), icône SVG, logo de
l'organisation en JSON-LD, image marquée « logo », à défaut le favicon ; une icône de moins de
48 px ne sert qu'en dernier recours. Le fichier est téléchargé, son type lu dans son contenu (pas
dans l'en-tête du serveur), puis conservé dans le stockage de Worms et servi par
`/api/logos/<dossier>`, derrière `requireDeal` et une politique de contenu qui neutralise les SVG.
L'interface n'interroge donc jamais un tiers et un logo reste lisible si le site change. Aucun
service d'icônes externe (Google, Clearbit) : ils apprendraient quelles sociétés le fonds regarde.
Garde-fous : http(s) seulement, aucune adresse interne, trois redirections, six secondes, 1 Mo.
`WORMS_LOGO_FETCH=0` coupe la récupération, car visiter le site révèle l'adresse du serveur.
La visite, qui ne peut pas lire une page d'un autre domaine, essaie les emplacements usuels des
icônes sur le site saisi.

**D60. Sociétés d'exemple : noms anglais, profils tech, logos dessinés.**
Le jeu d'exemple ressemble à un dealflow de fonds tech : noms en anglais, sociétés de logiciel,
de données ou de matériel piloté par logiciel, toutes avec un angle d'impact pour rester dans
la thèse Article 9. Les textes restent en français, comme l'interface. Le dossier complet devient
Oriel Carbon (ex-Ombelle Climat) ; le contenu, les chiffres et les pièges de la data room sont
inchangés, et toutes les citations ont été revérifiées par `demo:build`. Les logos sont dessinés
pour la démo (`demo/logos/<slug>.svg`), originaux, sans emprunt à une marque existante. Le seed
les range dans le stockage comme un logo récupéré, si bien qu'ils passent par la même route
contrôlée. Les noms ont été choisis pour ne pas désigner une société connue ; une ressemblance
avec une petite société existante reste possible et serait fortuite.

**D61. La messagerie cite les éléments du site par référence, jamais par leur nom.**
Un message peut citer une personne, un dossier ou un document, page comprise (« @Deck Oriel
Carbon p. 4 »). Le texte stocké ne garde que des identifiants (`@[d:…]`, `@[f:…:4]`,
`@[p:…]`) ; libellé et lien sont résolus à la lecture, pour chaque lecteur, par
`src/server/modules/refs.ts`. Conséquences : un dossier renommé reste juste dans l'historique,
et un lecteur hors du dossier voit « dossier restreint » sans que le nom fuie par la messagerie
(règle de cloisonnement). On ne cite que ce qu'on peut ouvrir soi-même, et une page au-delà du
document est refusée. Avant l'envoi, la saisie signale les membres qui n'ont pas accès à un
dossier cité. Un message qui mentionne quelqu'un devient une demande : il remonte dans son
Aujourd'hui avec le dossier cité et ouvre le message visé, mis en avant. Pour aller vite, la
liste de ce qui est citable est chargée une fois et filtrée dans le navigateur, et chaque dossier,
deck et document a un bouton « Partager » qui ouvre un message déjà rédigé, sans quitter la page.
La discussion propre à un dossier (onglet Équipe, `postMessage`) reste distincte : elle est
réservée aux personnes staffées.

**D62. Un espace compte à la manière d'Affinity, où chaque réglage agit.**
Comme dans Affinity, le compte se règle depuis le nom en bas de la barre latérale : un menu
(profil, notifications, boîte de réception, apparence, sécurité, thème, déconnexion) et une page
Paramètres à sections. Les outils de l'équipe (Connecteurs et journal) descendent juste au-dessus,
hors de la navigation métier. Nous n'avons repris que ce qui a un effet réel dans Worms : la page
d'accueil après connexion, les types qui entrent dans « Mes priorités », ce que compte la pastille
des messages, et les expéditeurs ignorés (l'équivalent de la liste « Do not track » d'Affinity),
qui sortent de sa propre boîte de réception sans rien masquer aux autres. Pas de synchronisation
personnelle d'agenda ou de messagerie : elle n'est pas branchée, la page montre la boîte du
fonds et renvoie aux Connecteurs. Le rôle et l'email ne se changent pas ici : ils fixent les
droits et relèvent de l'administration. Les préférences sont une colonne `prefs` (jsonb) validée
par Zod ; le profil, le mot de passe et les préférences sont inscrits au journal d'audit, d'où
vient l'« Activité du compte ». Dans la visite, sans serveur, ils sont retenus dans le navigateur.

**D63. Les véhicules vivent en base ; le Fonds suit la trame de référence.**
D58 décrivait un modèle riche (stratégies, principal, parallèle, SPV, répartition au prorata) tenu
dans un fichier. Il est remplacé par des véhicules en base, créés dans Worms depuis la page Fonds,
comme dans l'outil de référence : nom, millésime, devise, statut (actif, en levée, historique),
capital engagé, période d'investissement, et une thèse par véhicule (stades, tickets,
géographies, secteurs) publiée ou en préparation. Seule une thèse publiée complète (stades,
tickets, une géographie au moins) est publiable ; c'est elle qui contrôle les dossiers pressentis
(« Dans la thèse », « À clarifier », « Hors thèse »). Deux véhicules fictifs servent d'exemple. La fiche véhicule reprend les métriques de la référence (decks
reçus, analysés, taux de passage, dans la thèse, due diligence, questions ouvertes, entonnoir, flux
mensuel, secteurs, adéquation, capital, activité), calculées sur les seuls dossiers ouverts à la
personne. Écart assumé : l'entonnoir ne garde que des étapes emboîtées ; « analysés par Worms »
dépend du modèle, il reste dans les chiffres clés pour que l'entonnoir ne remonte jamais.

**D64. Barre latérale en trois parties, recherche, et un profil qui agit.**
La barre latérale nomme l'organisation, ouvre la recherche (⌘K) et range la navigation en
Espace de travail (Aujourd'hui, Boîte de réception, Messages), Investissement (Dealflow,
Portefeuille) et Fonds (Véhicules, Thèse du fonds, Équipe, Référentiels) ; les outils et le compte
restent en bas. La recherche couvre dossiers, documents, véhicules, personnes, pages et actions,
toujours filtrés par les droits. Mon profil ajoute la photo (type lu dans le contenu, 3 Mo), la
langue de travail et le fuseau horaire, qui servent à présenter dates et heures (les analyses
restent en français : changer leur langue imposerait de nouveaux pré-prompts évalués), le thème
automatique (il suit l'appareil), les notifications « tâches assignées », « mentions et réponses »
et un récapitulatif hebdomadaire affiché en tête d'Aujourd'hui (pas d'envoi par email, non branché).

**D65. Cartes du dealflow : le secteur et le ticket rapporté au tour.**
Une carte dit trois choses : qui, dans quel secteur, et quelle part du tour le fonds envisage
(jauge et « 8 / 22 M€ » ; en vert une fois investi). Le ticket envisagé devient un champ du
dossier (`deals.ticket_meur`, migration 0009), saisi d'un clic dans l'en-tête ; il ne peut pas
dépasser le tour. Score, alertes, équipe et durée restent sur la fiche du dossier et dans la vue
Liste. Les menus étape, responsables et véhicule s'ouvrent au survol (et au clic, au toucher, au
clavier) ; le menu véhicule montre, pour chaque véhicule, si le dossier entre dans sa thèse.

**D66. Revue complète : ce qui a été corrigé, ce qui reste.**
Deux revues indépendantes (code et parcours) ont été menées sur l'ensemble du site. Corrigé :
- Cloisonnement : un reporting d'une autre société ne peut plus être validé ; la page d'une source
  externe exige d'être membre du dossier ; un dépôt sur le dossier d'exemple exige d'en être
  membre ; le compte invité ne dépose, ne trie et ne modifie plus rien côté serveur
  (`requireTeam`) et ne voit plus le journal ; l'action de commentaire hors discussion du dossier
  (règle 3) est supprimée.
- Validation humaine : une ligne d'impact revue fait tomber la validation du questionnaire ; un
  mapping validé fait tomber celles de la synthèse LP et de la demande de données ; l'export LP ne
  sort que la synthèse existante, jamais une génération faite à l'export ; la page société ne
  génère plus rien à l'affichage.
- Performance : utilisateur, préférences et dossiers lus une fois par requête (`cache`),
  fichiers de configuration lus une fois par processus, index sur les filtres fréquents
  (migration 0010), bornes de taille et de nombre sur le dépôt.
- Écrans : Aujourd'hui sans cartes ni bandeau redondants ; une seule action rouge par écran ;
  « Rattacher au dossier » au lieu de « Mettre dans la boucle » ; bouton « Rejeter » libellé au
  lieu d'une croix ; l'étape ne se change plus que par son menu ; propriétaire affiché quand
  personne n'est staffé ; un risque d'impact-washing « documenté » n'est plus vert ; pastilles de
  non-lus neutres ; sources raccourcies à un mot entier ; vue Liste avec secteur, ticket et
  responsables ; fiche véhicule sans titres ni légendes redondants.
Laissé en l'état, à arbitrer : la longueur de l'Aperçu d'un dossier complet et les doublons entre
Aperçu, Recoupement et Risques ; les trois façons de noter un dossier ; la thèse du fonds et
celles des véhicules, qui se recouvrent ; Oriel Carbon à la fois en dernière phase et suivi en
portefeuille (voulu pour montrer le reporting) ; une seule page par participation ; un
vocabulaire unique (étapes, secteurs, rôles) partagé par le serveur, l'écran et la visite ; un
schéma Zod à la frontière de chaque action ; le découpage d'`artifact/app.js`.

**D67. Étapes : Phase 1, Phase 2, Due diligence ; colonnes resserrées au-delà de quatre dossiers.**
Les étapes suivent le vocabulaire de l'équipe : Deck reçu, Phase 1, Phase 2, Due diligence,
Investi. Les clés en base suivent la position (`phase1`, `phase2`, `dd`, migration 0011, journal
compris) : ce que chaque étape ouvre ne change pas. Questions et équipe en phase 1, recoupement et
impact en phase 2, mémo et vote en due diligence. Une colonne de plus de quatre dossiers se resserre
en liste (logo et nom, secteur et ticket en infobulle, tri au survol pour un deck reçu), limitée à
huit lignes ; la flèche de l'en-tête la déplie en cartes. Une colonne ne dépasse pas la hauteur de
l'écran : au-delà, elle défile. Huit decks fictifs s'ajoutent au jeu d'exemple pour le montrer.

**D68. Montants sur les cartes : seulement une fois investi. Portefeuille filtrable par véhicule. Bandeau de page.**
Avant l'investissement, « ticket / tour » mélange une intention et un fait : les cartes du dealflow
ne montrent plus que le stade du tour (Seed, Série A, B…), en pastille. La jauge « investi / tour »
n'apparaît qu'en portefeuille. Le ticket envisagé reste dans l'en-tête du dossier. L'étape
« Investi » s'appelle « Portefeuille ». La page Portefeuille perd le tableau SFDR consolidé, qui
relève du reporting du fonds. Chaque carte porte trois pastilles : stade, investi sur le tour,
secteur. Un menu choisit le périmètre : le fonds entier par défaut, ou un véhicule. Seules ses
participations restent, avec le montant qu'il y a investi. Un bandeau fin en haut de chaque page
la situe (section, puis dossier ou véhicule) et masque la barre latérale (⌘B, mémorisé dans un
cookie lu par le serveur, sans clignement). Les liens « ‹ Retour » qu'il remplace disparaissent.

**D69. Périmètre de travail sous le logo, thèse en cadrage, accueil personnel.**
- Sous le logo, le nom du fonds et, s'il a plusieurs véhicules, un sélecteur : tous les véhicules
  (par défaut) ou un seul. Le choix (cookie lu par le serveur) filtre le dealflow et le
  portefeuille ; un dossier sans véhicule reste visible partout, puisqu'il appartient au fonds.
  Le menu propre au portefeuille disparaît.
- Le nom du fonds n'est plus figé : `config/vehicles.json` donne la valeur de départ, un partner
  le renomme dans Mon profil (réglage en base, journalisé). Aucun nom de fonds en dur dans le code.
- La thèse devient un cadrage : stade, taille de tour, secteurs, trois phrases générales. ARR
  minimal, rôle dans le tour et pondérations, qui servent le score, sont repliés dans « Réglages du
  score ». Les critères ne changent pas (les évaluations en dépendent).
- « Ajouter une startup » quitte la barre latérale pour l'en-tête du Dealflow (raccourci n inchangé).
- Logo : tuile sombre et mot-symbole resserré, alignés sur leur centre optique.
- Aujourd'hui s'ouvre sur une phrase d'accueil, en Geist Serif, choisie selon l'heure et le jour,
  stable sur la journée.
- Connecteurs et journal : quatre onglets (connecteurs, gabarits, coût, journal). Le journal se lit
  en phrases (« Sacha Morin a passé Oriel Carbon de Phase 2 à Due diligence ») ; l'action brute reste
  visible en chasse fixe.
- Ménage : composants et fonctions sans appelant supprimés (StatCard, Banner, Divider, SourceLink,
  closeDb, themeOptions), imports morts retirés, libellé du journal des véhicules corrigé
  (`document.depot`).

**D70. Page Équipe : des équipes nommées, une ligne par personne, le détail sur sa fiche.**
Les puces de dossiers sur chaque ligne noyaient la page. Chaque personne tient désormais en une
ligne : nom, fonction et équipes, nombre de dossiers en cours et de participations, un raccourci
pour lui écrire au survol. Le détail passe sur sa fiche (`/fund/team/[id]`) : ses dossiers en
cours et son portefeuille, parmi ceux ouverts à qui regarde (cloisonnement inchangé). Les équipes
(« Space & Defense », « Climat & industrie ») sont de simples groupes : un nom unique et des
membres de l'équipe du fonds, sans effet sur les droits. Tout membre du fonds peut les créer,
modifier ou supprimer ; le compte invité non. Chaque geste est journalisé (migration 0012).

**D71. Mot-symbole en chasse fixe ; moins de texte d'accompagnement.**
Le logo devient « worms » en Geist Mono, la tête du ver réduite à un point de la couleur de marque
(proposition C). Le ver dessiné reste l'icône et ouvre l'accueil. Chasse aux lignes qui n'apportent
rien : la ligne de résumé d'Aujourd'hui (la liste dit déjà tout), les sous-titres qui reprennent
le titre ou les chiffres affichés juste dessous (Fonds, Thèse, Équipe, Référentiels, Connecteurs,
Messages, Mon profil, Portefeuille), les légendes des sections de l'analyse initiale et des
réglages, le compteur « N dossiers en cours » du Dealflow (chaque colonne a le sien), la phrase en
pied de la recherche, le bouton « Suivi IA » de la page Fonds (doublon de Connecteurs et journal).
Restent les précisions qui changent une décision ou évitent une erreur (expéditeurs ignorés, type
de priorité retiré, source d'un engagement).

**D72. Secteurs : une liste large, par famille, et des secteurs propres au fonds.**
Onze secteurs ne couvraient pas un fonds tech généraliste. La liste passe à quarante, rangés en six
familles (climat et énergie, industrie et matériaux, technologies, santé, société, services et
finance), et sert partout : thèse, fiche d'ajout d'une startup, libellés. Un secteur qui manque
s'ajoute depuis la thèse (`extraThemes`, libellé libre de 2 à 40 caractères) ; il est retenu
d'office et se retire d'un clic. Les clés existantes ne changent pas.

**D73. Une source s'ouvre sur trois niveaux : résumé, aperçu, document complet.**
Le tiroir de source garde le texte de la page (dépliable, avec le passage cité surligné), y ajoute
l'aperçu de la page avec navigation, et deux sorties : le document ou le deck complet, et la page de
l'entreprise. Les documents cités dans la messagerie ouvrent ce même tiroir au lieu du fichier brut.

**D74. Retrait de l'impact Article 9, du suivi de portefeuille et de l'avis de l'IA.**
Demande explicite, après comparaison avec Casian. Retirés : la grille SFDR (PAI, taxonomie, DNSH,
validation ligne par ligne) et ses référentiels ; les reportings rapprochés, alertes d'écart,
synthèse LP, boards et nouvelles ; le score de fit affiché, le jugement et les notes de la
synthèse, la thèse contraire. Le portefeuille devient une liste des participations ; une ligne
ouvre la fiche de la société dans la mémoire. Le score interne de la thèse reste calculé (il sert
au classement des dossiers), il n'est plus montré. Écarté : garder ces écrans repliés ; la demande
était de les supprimer, et une personne doit faire le travail de jugement.

**D75. La mémoire du fonds tient sur le dossier, pas sur une table « société » à part.**
Un dossier refusé n'est pas supprimé : il reste la société. La mémoire ajoute ce qui survit aux
décisions : les décisions elles-mêmes (une ligne par décision, jamais écrasée), la condition pour
revoir, la date de relance, les étiquettes, les notes, les personnes et qui les connaît. Écarté :
une table `companies` distincte des dossiers, qui aurait doublé chaque lecture et le cloisonnement.
Une société revue plus tard rouvre son dossier. « Déjà vu par le fonds » se calcule à partir des
personnes : un fondateur présent dans une autre société connue est signalé avec la décision prise.

**D76. Les agents préparent, une personne approuve ; aucun envoi direct.**
Cinq agents : relance à la date prévue, réponse après un refus, veille des sociétés refusées, tri
de ce qui arrive, complétion du dossier. Chacun dépose un brouillon dans « À valider » (Aujourd'hui)
avec la raison qui l'a fait naître. Approuver ouvre le message dans la messagerie de la personne ;
rien ne part de Worms. Sans modèle, les brouillons sont des gabarits remplis avec les faits gardés
(décision, motif, condition, pièces reçues) : rien d'inventé. Limites : un nombre de brouillons par
agent et par jour, et « Tout arrêter ». Pas de budget : l'analyse IA n'est pas facturée. Les agents
planifiés passent au plus une fois par heure, au chargement d'Aujourd'hui ou d'Agents, faute de
planificateur dans l'application.

**D77. Les questions vivent : origine, raison, importance, ordre, destinataire, réponse citée.**
Les dix questions de l'analyse entrent une fois dans la liste ; l'équipe en ajoute (fondateur,
interne, expert), les classe en les glissant, en coche plusieurs pour un seul message. Chaque pièce
ajoutée est relue contre les questions ouvertes : sans modèle, par recouvrement de termes ; un
passage candidat est proposé avec sa page, une personne l'accepte, la question est archivée avec
sa source (contrôlée contre le texte indexé). Écarté : archiver automatiquement, trop de faux
positifs pour une recherche lexicale.

**D78. Avis sur la décision : une ligne sur la fiche, pas de vote.**
Le vote go / no-go est retiré. Chacun donne son avis en une phrase sur la fiche du dossier ; la
ligne repliée montre qui a parlé et le dernier avis, dépliée elle montre les autres et le champ
pour écrire. Les avis passent par `postMessage` (cible `decision`) : réservés à l'équipe staffée,
ouverts en phase 1, comme la discussion.

**D79. Bilan de preuve et data room rangée.**
Le mémo montre, section par section, ce qui est vérifié (cité dans une pièce autre que le deck),
seulement déclaré (cité dans le deck), estimé par l'équipe (sans chiffre à sourcer) ou manquant
(un chiffre sans source). La data room se range en dossiers thématiques, se filtre par provenance
(startup, fonds, Worms, tiers ; un email d'un autre domaine que la société est « tiers ») et met
une pièce en quarantaine : elle sort de l'analyse et des réponses jusqu'à ce qu'on la relâche.

**D80. Boîte mail du fonds : la configuration maintenant, la connexion plus tard.**
Connecteurs montre la boîte du fonds : fournisseur (Gmail, Outlook, IMAP), adresse, dossier,
expéditeurs ignorés, ce que Worms lit et ce qu'il ne fait jamais. La configuration est gardée ; la
relève passe aujourd'hui par IMAP ou par les emails d'exemple, et chaque relève entre au journal
(filtre « Boîte mail »). Gmail et Outlook demandent une connexion OAuth, à réaliser plus tard.

**D81. Le suivi de portefeuille revient.**
Revenu sur la moitié portefeuille de D74, à la demande. Reportings rapprochés des indicateurs,
mapping mémorisé après validation humaine, alertes d'écart au budget, synthèse LP validée avant
export, boards et nouvelles : tout est rétabli tel qu'avant (tables recréées par la migration
0017). La fiche d'une participation renvoie à sa fiche mémoire, et l'inverse. L'impact Article 9,
le score, l'avis de l'IA, la thèse contraire et les votes restent retirés.

**D82. Connecteurs et journal deviennent deux sous-sections des paramètres.**
L'écran mélangeait des réglages techniques (variables d'environnement, modèles, gabarits, coût et
latence) et ce qui sert à l'équipe. Restent : la boîte mail du fonds, une ligne par branchement
dit simplement (analyse IA, agenda, CRM) avec son état, et le journal en phrases, filtrable par
dossiers, portefeuille, boîte mail et agents. Le code d'action brut, les gabarits et les coûts
sortent de l'interface ; ils restent dans `prompts/`, `ai_calls` et `npm run evals`. L'ancienne
adresse `/admin` mène aux nouvelles sections.

**D83. Le contenu part du bord gauche et du haut, et s'arrête à une largeur de lecture.**
Correction de D-mise en page fluide : étiré jusqu'au bord droit, le texte devenait trop long à
lire sur un grand écran. Le contenu reste collé au cadre à gauche et en haut, et s'arrête à
1 280 px. Le tableau du dealflow garde toute la largeur : ses colonnes en profitent.

**D84. Passage de nettoyage : ce qui n'était plus montré n'est plus calculé.**
Le score par critère (table `scores`, `fitScore`, pondérations de la thèse), le verdict du
screening, le jugement, les notes, l'« ce qui ferait changer l'avis » et la relance proposée de la
synthèse, la thèse contraire : retirés de l'écran en D74, ils restaient demandés au modèle et
stockés. Ils sortent des prompts (screening 4, synthèse 3, changement 3), des schémas, du jeu
d'exemple et de la base (migration 0018). La thèse ne porte plus de critères notés : elle cadre la
lecture. Autres nettoyages : un seul repli d'accents partagé (`src/lib/text.ts`), la recherche de
réponses aux questions réutilise le découpage de la recherche, la logique des documents et des
questions quitte les actions serveur pour leurs modules, les actions de cette session importent
leurs modules sans import dynamique, une quarantaine d'exports locaux ne sont plus exportés.

**D85. Messagerie : réagir, répondre, joindre.**
Quatre réactions courtes (👍 ❤️ 😄 👀), une par personne et par réaction, ajoutées ou retirées d'un
clic. Une réponse cite le message visé (auteur et première ligne) ; la citation ramène au message.
Les pièces jointes viennent de l'ordinateur (cinq par message, 20 Mo chacune, PDF, Office, CSV,
texte, images ; pas de SVG ni d'exécutable), sont rangées dans le stockage et ne s'ouvrent que pour
les membres de la conversation ; les documents des dossiers se citent toujours par « @ ».
Disposition reprise des messageries d'équipe : mes messages à droite, ceux des autres à gauche avec
leur nom. L'auteur modifie son message (marqué « modifié », les mentions sont recalculées) ou le
supprime : sa place reste, « Message supprimé », pour que les réponses qui le citent gardent leur
sens ; texte, pièces jointes et réactions partent. Écartés : fils de discussion séparés, émojis
libres.

**D86. L'accueil devient une porte d'entrée, pas un tableau de bord.**
Une phrase centrée, trois chiffres qui disent ce qui attend (à valider, priorités, decks à trier,
chacun avec une phrase), trois portes vers les espaces de travail (dealflow, portefeuille,
mémoire). Le détail quitte l'accueil : « À valider » et « Priorités » ont leurs pages
(`/today/a-valider`, `/today/priorites`). L'identité tient dans un ver dessiné en trait fin, d'après
nature (corps fuselé, anneaux, clitellum, tête au point de la marque, trace dans la terre), qui se
trace à l'arrivée ; sa ligne médiane suit `smoothPath`, et `sampleSmooth` pose le contour et les
anneaux sur la même courbe. Sur un petit écran, la barre latérale se replie d'office et s'ouvre
par-dessus la page.

**D87. Worm Agents : une extension montrée comme telle, et des agents qu'on demande.**
La page s'appelle « Worm Agents », avec sa marque (le ver du logo, deux antennes). Chaque agent
tient sur une ligne repliée (nom, degré d'autonomie, activité du mois, interrupteur) et se déplie
sur son détail. Un encadré dit que la page est un exemple d'extension : le cœur de Worms reste
le dealflow, la due diligence et le portefeuille. « Demander un agent » consigne un nom, ce que
l'agent préparerait et quand ; la demande reste « à l'étude » et n'exécute rien. Une personne de
l'équipe produit décide de la mettre en production. Stockées dans `settings` (`agentRequests`),
sans nouvelle table : c'est une liste courte, sans requête.

**D88. La boîte de réception dit ce qu'est chaque email et propose un geste.**
Six types, par règles lisibles et sans modèle (`src/lib/inbox.ts`) : nouveau deck (société
inconnue), pièce pour un dossier, reporting, société refusée qui revient, présentation sans pièce
jointe, information. Deux volets : la liste à gauche (à traiter, traités, recherche, filtre par
type), l'email ouvert à droite avec « Ce que Worms a reconnu » (expéditeur déjà en mémoire,
domaine de la société, motif du refus et condition pour revoir, autres emails du domaine,
brouillon d'agent lié) et le geste proposé : créer le dossier, ranger dans le dossier, demander le
deck (réponse préparée, ouverte dans la messagerie), classer, confier à une personne (colonne
`assigned_to` ; l'email entre dans ses priorités), ignorer l'expéditeur pour soi. Une présentation
sans pièce jointe reste à traiter ; une lettre d'information est classée d'office et se remet à
traiter. Cinq emails d'exemple s'ajoutent (`npm run demo:build -- --emails`).

**D89. La mémoire se filtre, s'exporte après validation, et garde l'histoire de chaque société.**
Filtres repliés dans un menu (étape, secteur, tour, motif de la décision, étiquettes, responsable,
origine, relance, dernier contact), retirables un à un, écrits dans l'adresse. Les mêmes fonctions
(`src/lib/memory-filter.ts`) servent l'écran et l'export : ce qui sort est ce qu'on voit. Export
CSV (point-virgule, BOM, pour Excel en français) ou Excel, des sociétés affichées ou de toutes.
Règle 2 : l'objet validé est l'empreinte du contenu exporté ; la personne valide « N sociétés »,
la route `/api/memoire/export` appelle `requireApproval` et répond 403 sinon ; une liste qui a
changé doit être revalidée. Sur la fiche, l'onglet Historique raconte, mois par mois, les
échanges (emails, questions, messages approuvés), les décisions et leurs motifs, les avancées
d'étape, les pièces et les notes. L'onglet Réunions liste les notes saisies et annonce les notes
de réunion connectées (agenda, outil de prise de notes), pas encore branchées.

**D90. Une priorité se lit en quatre temps : son type, la société, l'action, qui la demande.**
La ligne commençait par « Hélène : @Sacha Morin tu peux reprendre Deck Oriel Carbon · p. 4… » :
le type, la société et l'auteur étaient noyés dans le texte. Chaque ligne porte désormais une
étiquette de type (Deck, Document, Message, Tâche, Relance, Reporting, Board, Mémo, Email, Alerte),
la société en gras, l'action à faire sans répéter la société, puis la personne qui demande et le
lieu de la demande (un groupe, un message privé, un email confié, une tâche confiée). Une demande
reçue en message prend le type de ce qu'elle cite : le deck, sinon un document, sinon « Message ».
La mention de soi-même est retirée du texte, le deck du dossier devient « le deck ». Ce qui est
calculé par Worms (reporting, board, mémo) n'a pas de demandeur et n'en invente pas. L'échéance est
relative (« dans 2 j », « 3 j de retard ») ; la date exacte reste en infobulle.

**D91. La visite est hébergée sur Netlify, reconstruite depuis `main`.**
Un lien public montre mieux le produit qu'un artefact : adresse propre, page plein écran, mise à
jour à chaque push. Netlify construit la page autonome, pas l'application Next.js : aucune base,
aucun modèle, aucune clé côté hébergeur, seulement les données fictives du jeu d'exemple. Le site
s'ouvre sans compte mais n'est pas indexé par les moteurs de recherche. `worms.netlify.app` étant
pris, l'adresse est `worms-demo.netlify.app`.

**D92. Import en masse : un dossier par deck, vérifié avant création ; les sites seuls attendent.**
Chaque deck est lu pour le nom et le site, la personne corrige, puis un dossier est créé par deck et
son analyse lancée (sans modèle connecté, elle reste en attente, comme pour un dépôt unique). Un deck
déjà connu est signalé « Déjà présent » au lieu d'être doublé. La création depuis un site seul est
montrée « À venir » : lire et analyser un site demande un modèle et une collecte web, et Worms ne
simule pas une analyse qu'il ne fait pas. Écarté : un import qui crée les dossiers sans relecture.

**D93. « Rejeter » garde son nom ; « À suivre » et « Reporter » ne changent pas l'étape.**
Casian dit « Passer » ; Worms garde « Rejeter », le mot de la base des rejets et des écrans existants.
« À suivre » enregistre la décision « suivre » dans la mémoire, avec une condition pour revoir et une
relance facultatives. « Reporter » exige une date et range un motif ; c'est un rappel interne : la
priorité dit « Revoir le dossier » et renvoie au dossier, et l'agent de relance ne prépare pas
d'email au fondateur pour cette date. Les motifs suivent la liste de Casian (onze, plus un motif
libre) ; les anciens motifs restent lisibles sur les dossiers déjà rejetés.

**D94. Les notes d'un dossier sont celles de la mémoire, rangées en dossiers.**
Une seule table de notes : la fiche société et le panneau du dossier montrent les mêmes. Un champ
`folder` les range ; trois dossiers sont proposés, les autres se créent en les nommant. Le panneau
ne masque pas la page : on prend des notes en lisant l'analyse.

**D95. Les notifications se calculent, elles ne se stockent pas.**
La liste vient des messages, des tâches, des emails confiés et du journal des dossiers qu'on porte
ou sur lesquels on est staffé, sur trois semaines. Seule la date de dernière lecture est retenue,
dans les préférences du compte, sans entrée au journal. Les réglages de notifications existants
(tâches, mentions) s'appliquent à la cloche. Écarté : une table de notifications à tenir à jour.

**D96. Quatre droits de décision, appliqués par le serveur ; toute l'équipe les a par défaut.**
Trier les decks, faire avancer un dossier, décider d'investir, valider un export. Un partner les
règle par rôle ; la colonne Partner reste cochée pour que personne ne s'enferme dehors. Par défaut
tout le monde garde chaque droit : le comportement existant ne change pas tant qu'un partner ne
restreint rien. Le refus est une `UserError` qui dit à qui le droit est réservé. L'invitation crée
le compte et affiche un mot de passe provisoire une seule fois ; aucun email ne part de Worms.

**D97. Data room : ZIP et dossier entier maintenant, Google Drive et lien plus tard.**
Le ZIP est ouvert côté serveur (jszip, déjà présent) : pièces lisibles seulement, fichiers système
écartés, 30 pièces au plus. Le dossier entier passe par le navigateur. Le dossier de rangement se
choisit au dépôt, ou reste automatique d'après la catégorie. Google Drive et un lien de data room
demandent une connexion OAuth ou un téléchargement distant : « À venir ».

**D98. La boîte de réception suit les gestes d'une messagerie ; Worms ajoute une proposition.**
Les retours : écran brouillon, prochaine étape difficile à voir. La liste, la barre d'outils et
l'enchaînement d'un email au suivant reprennent ce que l'équipe connaît déjà. Ce que Worms reconnaît
n'est plus un bloc à part : il justifie l'unique geste proposé (créer le dossier, ranger dans tel
dossier, demander le deck, classer). Les six filtres par type deviennent un menu ; une pastille par
ligne dit ce que Worms propose. Ranger lance l'analyse sans quitter la boîte : le dossier s'ouvre
depuis l'email traité. Écarté : ouvrir le dossier après chaque rangement, qui coupait le tri.

**D99. Deux agents de plus, pour l'analyste ; les cinq premiers restent.**
Tri, complétion, relance, réponse après refus et veille couvrent l'arrivée et la sortie d'un
dossier. Il manquait le milieu, le quotidien de l'analyste : préparer l'appel avec le fondateur et
réclamer les pièces. « Préparer l'appel » se déclenche à trois questions ouvertes au fondateur ; la
note approuvée rejoint les notes du dossier, dossier « Appels ». « Demander les pièces » compare la
data room à une liste par étape (phase 1 : finances, clients ; phase 2 : capital et statuts,
produit ; due diligence : équipe) et prépare l'email ; il ne revient que si la liste change. Comme
les autres : gabarits remplis avec les faits du dossier, rien ne part sans une personne.

**D100. La thèse dit où le fonds investit, et ce qui fait dire oui ou non.**
« Que finance le fonds » doublait la description, « Que ne finance-t-il pas » renvoyait à une
politique sans la citer. Les trois questions qui les remplacent donnent aux analyses des critères
utilisables : le signe d'une société prête, ce qui fait passer, la raison de choisir le fonds. Les
régions rejoignent le cadrage, en liste fermée pour rester comparables d'un dossier à l'autre.

**D101. L'accueil cherche au lieu d'illustrer ; la recherche de la barre latérale reste.**
Les propositions d'illustration n'ont pas convaincu : l'accueil garde le logo et la typographie, et
gagne une recherche au centre, le premier geste de qui arrive le matin. Elle reprend la palette ⌘K
(mêmes résultats, mêmes droits) en ligne, résultats sous la barre. La barre latérale garde son champ :
c'est le seul accès à la recherche sur les autres pages, et le doublon ne se voit que sur l'accueil.
Le rapprochement approximatif de la palette faisait remonter des dossiers sans rapport (« oriel »
trouvait presque tout) : chaque mot tapé doit maintenant se retrouver dans l'entrée.

**D102. Worm Agents est une vitrine ; les brouillons des agents sont retirés.**
Les brouillons n'étaient pas compris : une page de plus à surveiller, pour des gabarits écrits sans
connaître les process réels du fonds. Un agent utile s'écrit sur un process exact (déclencheur,
pièces, délais, qui valide) ; il faut le relever avec l'équipe avant de l'automatiser. Le moteur, sa
table et ses réglages sont retirés. La page dit ce qui viendra et recueille les demandes de l'équipe,
qui deviennent la liste des process à décrire. La règle reste : un agent prépare, une personne valide.

**D103. Worm Agents tient en une phrase.**
Une liste d'agents « à venir » promettait un contenu précis avant d'avoir relevé les process du
fonds. La page dit l'intention, des agents intégrés pour les analyses et les tâches récurrentes, et
rien de plus. Les demandes d'agents sont retirées avec elle : les process se relèveront avec l'équipe.

**D104. L'anglais se pose au rendu, sur un dictionnaire tiré du code.**
Envelopper chaque texte des 180 fichiers dans une fonction de traduction aurait pris des jours et
doublé la visite. Le français reste la langue source : chaque texte du code est sa clé, un gabarit
devient un motif à trous, et un script relève tout (`npm run i18n`). En anglais, le dictionnaire se
charge à part et s'applique au rendu, une fois l'hydratation faite (sinon React compare un texte
déjà traduit). Le même traducteur sert l'application et la visite. Limites assumées : le contenu
(analyses du jeu d'exemple, documents, emails) reste dans sa langue ; une phrase coupée en morceaux
dans le JSX se traduit morceau par morceau, d'où la règle d'écrire une phrase à pluriel variable
en un seul gabarit. La vérification bloque tout texte nouveau sans traduction.

**D105. Les analyses d'exemple se traduisent, pas leurs sources.**
Les analyses du jeu d'exemple ont été produites en français ; en anglais, elles se lisent dans un
dictionnaire à part (`src/i18n/en-demo.json`), sur le même mécanisme que l'interface. Les passages
cités restent dans la langue du document, comme une analyse anglaise qui citerait une pièce française :
c'est ce texte que `makeResolver` contrôle. Les exports suivent la même règle (phase 54) : ils sortent
dans la langue de la personne qui exporte, sources citées dans leur langue d'origine. Un modèle connecté
écrira dans la langue demandée le jour où le prompt la portera.

## Blocages rencontrés

- **Sites des outils du benchmark inaccessibles depuis la session.** Le benchmark repose sur des
  recherches web et sur les connaissances du modèle ; chaque cellule concernée est signalée.
- **Essai Casian** : impossible au début du projet ; fait le 19 novembre 2026, une fois le site autorisé dans l'environnement.
- **gitleaks non téléchargeable** : remplacé par `npm run secrets:scan`, qui applique des règles
  équivalentes aux fichiers suivis et à tout l'historique.
- **`docker compose up` dans le bac à sable** : les conteneurs ne traversent pas le proxy réseau
  de la session pour `npm ci`. Testé en injectant le proxy au build, sans modifier le Dockerfile
  livré. Sur une machine normale, aucune manipulation n'est nécessaire.
- **pgvector pour PGlite** : déplacé dans un paquet séparé (`@electric-sql/pglite-pgvector`).
