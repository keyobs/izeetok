# Reprise : ralentissements de navigation en local

Date : 30 novembre 2026. Branche : `feat/account-page`.

## État courant — catalogue et évaluations backend, 1er décembre 2026

Sur `feat/improve-perfs`, après le commit frontend `56815bf`, l’utilisateur a
validé l’alimentation PostgreSQL depuis le CSV puis par les grilles analysées.
Ces changements sont livrés dans `5018e6f` (schéma et migration) et `2565b56`
(calculs partagés, API et intégration frontend), sans push. Le CSV utilisateur
modifié reste préservé ; ses 712 tirages ont été
importés localement, sans modification de ce fichier par l’agent.

- `Draw` reste exclusivement l’historique officiel. La commande explicite
  `pnpm db:import-draws` importe les ajouts/corrections du CSV en transaction,
  conserve les tirages absents du fichier, initialise leurs grilles dans le
  catalogue, puis publie un `OfficialHistorySnapshot` immuable et versionné.
  Un second import du même fichier a produit 0 insertion et 0 modification,
  avec la même révision. Aucun import ni migration n’a lieu pendant un build.
- La migration `20261201160000_add_grid_evaluation_catalogue` ajoute `Grid`,
  `OfficialHistorySnapshot` et `GridEvaluation`. Les contraintes SQL garantissent
  les grilles canoniques, l’unicité des évaluations par grille/historique/version
  et au plus un historique courant. La migration est appliquée à la base locale
  et à une base de test distincte.
- Le catalogue conserve les features/descripteurs intrinsèques par version ; les
  évaluations persistent scores, correspondances, variations et voisins. Les
  verrous transactionnels PostgreSQL dédupliquent les calculs concurrents entre
  processus. Les grilles testées ne deviennent ni des tirages officiels ni des
  favoris `SavedGrid`/participations `GridPlay`.
- Les analyses publiques n’enregistrent pas l’identité des visiteurs ni un journal
  personnel. Les données se dédupliquent par numéros et étoiles triés. Les anciens
  résultats restent liés à leur historique d’origine après correction/import.
- Les fonctions pures nécessaires à l’évaluation et le parsing CSV ont été déplacés
  vers `packages/analysis/`, consommé par l’API et le frontend ; les imports des
  consommateurs/tests ont été adaptés. Backtests et pipeline Discovery restent
  purs dans le frontend. `CONTEXT.md` précise les objets du domaine.
- `GET /analysis/history` fournit la totalité de l’historique et sa révision ;
  `POST /analysis/evaluations` valide les entrées, vérifie l’Origin et limite les
  requêtes. Il renvoie 409 si la révision demandée est obsolète et 503 si l’import
  n’a pas encore initialisé l’historique. Il n’existe pas de route publique d’import.
- `data/analysisApi.ts`, `useDraws.ts`, les requêtes/hook d’évaluation et les
  requêtes Géométrie utilisent ce contrat. Le frontend ne lit plus le CSV pour
  son historique courant et n’utilise aucun fallback silencieux. Il revalide
  l’historique après une minute, ou immédiatement sur 409, puis recalcule sous
  la bonne clé. TanStack Query partage toujours les réponses entre consommateurs.
- Le calcul des scores, variations et voisins est côté API. Le modèle Discovery
  reste dans son Worker navigateur, sur le même snapshot officiel ; sa migration
  serveur n’est pas incluse dans cette étape de catalogue et d’alimentation.
- Le benchmark utilise désormais la vraie API d’analyse et son historique. Seuls
  les appels d’authentification sont simulés avec 401. Il faut lancer et alimenter
  le backend avant de le lancer ; les anciennes mesures ci-dessous documentent
  la phase frontend/CSV et ne constituent pas une comparaison de ce nouveau flux.

Vérifications de cette étape : TypeScript, lint et build réussis ; 44 tests API
unitaires réussis ; 233 tests frontend réussis et le même échec Compte préexistant
sur l’e-mail activé ; 8 E2E réussis avec fixtures du contrat API. Les 4 tests
d’intégration PostgreSQL réussissent sur `izeetok_test`, dont import idempotent,
concurrence entre deux services, correction d’un tirage, refus d’une révision
obsolète et rollback d’une contrainte SQL après un début d’écriture.
Deux contextes Chromium indépendants ont aussi parcouru la vraie API/base locale :
une seule ligne de catalogue et d’évaluation pour la grille de contrôle, avec
Géométrie et Discovery accessibles sans erreur navigateur. La base locale comptait
712 tirages, 713 grilles uniques et 1 évaluation après ce contrôle.

## Étape frontend initiale au 1er décembre 2026 — `feat/improve-perfs`

Le plan frontend est implémenté sur cette branche. L’utilisateur confirme le
1er décembre que les performances de navigation sont nettement meilleures.
La migration des calculs backend reste à définir : l’API et le frontend ne
partagent pas encore un contrat de version d’historique CSV/PostgreSQL.
Zustand n’a pas été ajouté : le contexte de grille existant et TanStack Query
couvrent le besoin actuel.

Changements effectifs :

- `analysis/draw/prepareHistory.ts` prépare les descripteurs, features, populations
  et fenêtres temporelles uniquement à partir de l’historique fourni.
  `evaluateGrid` conserve son API ; `evaluatePreparedGrid` réutilise ces données
  et les features de la grille sans répéter les extractions dans chaque fenêtre.
- `data/createDrawDataset.ts` et `hooks/useDraws.ts` préparent le dataset une fois
  au chargement du CSV et calculent son SHA-256 sur tout son contenu et son ordre.
  Une correction d’un ancien tirage produit une autre révision.
- `features/evaluation/gridQueries.ts`, `useGridStatistics.ts` et
  `useEvaluationPage.ts` partagent les scores, correspondances et variations
  entre consommateurs et remontages. La clé de grille est canonique ; elle
  inclut aussi révision de dataset et version du calcul.
- `features/geometry/geometryQueries.ts` et `useGeometryPage.ts` séparent les
  agrégats historiques et les résultats de la grille de référence. L’exclusion
  du dernier tirage de ses propres voisins figure dans la clé du résultat.
- `features/discovery/useDiscoveryPage.ts`, `runDiscovery.ts`,
  `discovery.worker.ts` et `discoverStructure.ts` utilisent les features préparées
  et exécutent le pipeline dans un Worker. Annulation, erreurs, libération du
  Worker et réessai sont gérés ; un résultat terminé reste en cache au retour.
  StrictMode peut annuler le premier montage et démarrer un autre Worker en dev.
- Les requêtes historiques/Discovery restent fraîches pour des entrées identiques
  avec une rétention inactive de 30 minutes ; les requêtes propres à une grille
  ont une rétention inactive de 10 minutes. Il n’y a pas de persistance navigateur
  des résultats. Le nettoyage de session `queryClient.clear()` est conservé.
- `app/router.tsx`, `AppLayout.tsx`, les deux `Screen`, `GeometrySkeleton.tsx`,
  `DiscoverySkeleton.tsx` et `components/skeleton/` couvrent séparément le
  chargement des routes et celui des résultats. Utilisation de `route.lazy` et
  de l’état du routeur : l’essai avec React `lazy`/`Suspense` ajoutait une attente
  de révélation du fallback lors du premier passage dans ces mesures locales.
- Le rendu Recharts des points dominait encore les retours après ajout du cache.
  `components/scatterPoints/ScatterPoints.tsx` utilise les échelles publiques
  Recharts et une couche SVG simple, sans arbre de composants et souscription au
  store par point. Tous les points sont conservés, avec couleurs, repère de
  référence et tooltips souris/clavier. Aucun `SpatialEmbedding` n’est recalculé
  par la vue. L’histogramme Géométrie s’affiche sans animation d’entrée ; les
  animations du résumé de grille restent inchangées.
- `components/dataLoadError/DataLoadError.tsx` accepte un message propre au
  chargement de page ou au calcul. Le bouton Laboratoire et son handler attendent
  les données, pour empêcher un backtest sur l’historique encore vide pendant
  le chargement asynchrone du dataset.
- Tests adaptés/ajoutés pour le cache partagé, grilles réordonnées, révisions de
  dataset, scores de référence, fenêtres historiques, seeds, Worker, layout et
  chargement. `e2e/analysis-navigation.spec.ts` couvre le vrai Worker, son réessai,
  la navigation pendant le chargement, la réutilisation au retour et les points
  consultables au clavier. README et changelog décrivent le comportement livré.

### Comparaison reproductible en production locale

`scripts/measureNavigation.mjs` et `pnpm perf:navigation` remplacent le script
exploratoire éphémère. Le commit de départ `18dc05c` a été reconstruit dans un
dossier temporaire et comparé séquentiellement au build modifié, avec le même
script et Chromium 149.0.7827.55, viewport 1366 × 900, 710 tirages et grille
`[3,7,19,31,42]` / `[2,9]`. Vérifier la version exacte du navigateur dans les
sorties JSON avant de réutiliser cette comparaison.

Trois contextes neufs, chacun parcourant Geometry → Discovery → Geometry →
Discovery après Évaluation. Chronométrage dans le navigateur, du clic programmatique
jusqu’aux résultats et à tous les points des nuages, puis deux frames. API simulée
avec 401 ; les animations des jauges et, pour l’ancien build, de l’histogramme ne
sont pas attendues. Ce petit échantillon ne constitue pas un engagement de latence.

| Navigation | Avant : médiane (min–max) | Après : médiane (min–max) |
| --- | ---: | ---: |
| Géométrie, première ouverture | 290 ms (288–332) | 202 ms (169–216) |
| Géométrie, retour | 182 ms (181–198) | 99 ms (82–132) |
| Discovery, première ouverture | 531 ms (530–531) | 548 ms (531–565) |
| Discovery, retour | 115 ms (115–115) | 49 ms (49–64) |

La première ouverture Discovery n’est pas accélérée sur cette mesure : le
chargement et le démarrage du Worker ont un coût. En revanche, aucun long task
du thread principal n’a été observé pour ses navigations après modification,
contre un blocage de calcul d’environ 410 ms à la première ouverture avant.
Géométrie conserve des tâches longues de rendu : l’amélioration ne signifie pas
leur disparition. Le bundle principal dépasse encore 500 ko.

Commande reproductible, serveur déjà lancé :

```sh
PERF_URL=http://127.0.0.1:5187/evaluation pnpm perf:navigation
```

Chrome installé est utilisé par défaut. `PERF_CHROMIUM_PATH` permet de choisir
un exécutable ; `PERF_RUNS` règle les répétitions. Les fichiers de cette session
sont dans `/tmp/izeetok-perf-comparison-before.json` et
`/tmp/izeetok-perf-comparison-after.json` et peuvent disparaître. Le script suppose
que le serveur mesuré utilise le CSV committé du checkout courant. Aucun profil
CPU détaillé ni profil React DevTools n’a été réalisé dans cette passe.

### Vérifications de cette implémentation

- `pnpm check`, `pnpm lint`, `pnpm build` et `git diff --check` réussis sous Node 26.
- `pnpm test:run` : API 42/42 ; frontend 232 réussis et 1 échec préexistant dans
  `features/account/AccountPage.test.tsx:42` (attend encore l’e-mail désactivé).
  Cet échec est aussi reproduit en exécutant le test sur le commit de départ,
  dans la copie temporaire. Aucun code Compte n’a été modifié.
- `pnpm test:e2e` : 8/8 réussis. Vérifications visuelles desktop/mobile à 1366 et
  390 px : pas de débordement horizontal ni d’erreur navigateur observée.
- Tests d’intégration PostgreSQL non exécutés : aucun changement API/base.

## Objectif initial du 30 novembre 2026

L’utilisateur constate que la navigation entre onglets est devenue très lente en
local après les évolutions récentes. Le diagnostic reste ouvert : les premières
optimisations ont amélioré certaines mesures, mais l’utilisateur n’a pas confirmé
que le problème est résolu. Reproduire son problème et établir un profil avant de
poursuivre les changements. Ne pas considérer les hypothèses ci-dessous comme des
causes démontrées.

## État livré et commits

- `30f1005` : gestion du compte, Ant Design, LocatorJS et amélioration de la saisie
  des grilles (focus estompé, remplacement, confirmation au blur, Échap).
- `62d702b` : ajout de MUI par l’utilisateur.
- `85abd41` : refonte atomique du résumé de grille, avec métriques MUI.
- `abbf7d3` : premières optimisations de navigation, isolées pour pouvoir les
  comparer ou les retirer indépendamment de la refonte.

Aucun push effectué. `AGENTS.md` et `artifacts/` sont restés non suivis et hors de
ces commits. Ils contiennent notamment les consignes locales et la maquette ; ne
pas les supprimer. Leur présence dépend du workspace dans lequel on reprend.

## Refonte de grille à préserver

Le dossier `apps/web/src/components/gridInput/` a été remplacé par :

```text
components/
  summaryGrid/
    SummaryGrid.tsx
    form/
      GridForm.tsx
      GridInput.tsx
      useGridInput.ts
    metrics/
      GridMetrics.tsx
      ScoreMeter.tsx
      GridScoreStat.tsx
      GridHistoryStat.tsx
  feedbacks/
    BubbleHelper.tsx
```

Les styles et tests existants du formulaire ont été déplacés avec lui.
`AppLayout.tsx` compose `SummaryGrid`, et `GeometryScreen.tsx` utilise directement
`GridForm` pour la saisie libre. Les calculs communs sont dans
`features/evaluation/useGridStatistics.ts`, consommé aussi par
`useEvaluationPage.ts`.

Fonctionnement validé dans le navigateur :

- Le formulaire conserve son style et son bouton immédiatement après les champs.
- Les statistiques correspondent à la dernière grille validée, pas au brouillon.
- Historique en première position, puis structure, originalité, temporalité et
  confiance. Titres sous les cercles, légendes en tooltip.
- Jauges animées au chargement/changement de grille, avec réduction des animations
  respectée. Une rangée desktop d’environ 80 px ; deux colonnes sur petit écran.
- Les états historique vide, chargement et erreur ne deviennent pas « jamais
  sortie ». Une correspondance exacte inclut cinq numéros et deux étoiles.
- La bulle générale contient l’avertissement : « Toutes les grilles valides ont
  la même probabilité théorique. Ces statistiques ne prédisent aucun tirage. »

## Optimisations exploratoires déjà appliquées

Dans `abbf7d3` :

1. `hooks/useDraws.ts` : `staleTime: Infinity` sur la requête CSV. Cela évite les
   refetch automatiques de React Query à chaque montage/focus. Attention :
   `CsvDrawRepository.ts` mettait déjà la promesse de lecture en cache ; les
   refetch précédents ne signifiaient donc pas nécessairement un nouveau réseau
   ou parsing. Un `refetch()` ne contourne pas ce cache du repository.
2. `features/discovery/useDiscoveryPage.ts` : remplacement du `useMemo` de
   `discoverStructure` par une requête React Query, clé contenant configuration
   et historique complet, avec `staleTime: Infinity`. Le résultat survit aux
   changements de route tant que le cache est conservé. `gcTime` reste celui par
   défaut de React Query. Le premier calcul reste synchrone sur le thread UI :
   aucun Worker n’a été introduit. Le coût du hachage de cette clé reste à mesurer.
3. `GeometryScreen.tsx` et `DiscoveryScreen.tsx` :
   `isAnimationActive={false}` sur les nuages de points Recharts. Les animations
   des jauges MUI et celles des autres graphiques ne sont pas désactivées.
4. `summaryGrid/SummaryGrid.tsx` : export via `memo(SummaryGrid)` pour éviter les
   rendus dus uniquement au changement d’onglet si les props restent identiques.

La logique scientifique, les seeds et la configuration Discovery sont inchangées.

## Mesures obtenues et limites

Navigation exploratoire avec Chromium headless, serveur Vite local, historique CSV
réel de 710 tirages, grille enregistrée `[3,7,19,31,42]` et étoiles `[2,9]`.
Les appels `/api/**` étaient simulés avec HTTP 401 : ces mesures n’étudient pas
l’impact d’une session réelle, du refresh ou du backend.

| Navigation | Avant optimisations | Après optimisations |
| --- | ---: | ---: |
| Géométrie, première ouverture | 1 585 ms | 1 092 ms |
| Géométrie, retour | 1 757 ms | 934 ms |
| Discovery, première ouverture | 2 536 ms | 1 100 ms |
| Discovery, retour | 1 433 ms | 403 ms |

Ces chiffres sont indicatifs, issus d’un passage par variante, sans profil CPU ni
statistique. Le script mesurait le temps côté Node autour du clic Playwright,
attendait volontairement 250 ms, puis un titre de page attendu et deux
`requestAnimationFrame`. Il inclut donc de l’attente et le coût d’automatisation.
Le titre Discovery peut désormais apparaître avant la fin du calcul asynchrone
piloté par React Query : la première ouverture n’est pas une comparaison fiable
du temps jusqu’aux résultats complets. Les nombres annoncés dans la conversation
ne constituent pas un benchmark reproductible ni une preuve de résolution.

Une première mesure limitée à deux frames après le clic donnait des délais bien
plus courts ; elle ne garantissait pas que la route et ses résultats étaient
entièrement rendus. Ne pas la réutiliser comme mesure utilisateur.

## Pistes à examiner

- Demander sur quels onglets, avec quelle grille et sur quel serveur local le
  problème persiste ; comparer première ouverture et retours.
- Faire un profil Performance du navigateur et un profil React : temps de calcul,
  rendu des SVG, longues tâches et compilation Vite à froid/à chaud.
- Comparer développement et build de production servi localement.
- Mesurer séparément l’impact de LocatorJS et de StrictMode, sans les retirer
  définitivement sur une supposition. LocatorJS est initialisé en développement
  dans `main.tsx` et instrumente les JSX via Babel dans `vite.config.ts`.
- Discovery effectue PCA, plusieurs K-Means/silhouettes, bootstrap, densité et
  comparaison synthétique. Vérifier si le premier calcul bloque significativement
  le thread UI ; un Worker serait une évolution possible après mesure.
- Géométrie affiche deux nuages contenant l’historique. Mesurer le coût réel des
  points Recharts, même sans animation.
- `useGridStatistics` partage la logique mais pas un résultat calculé unique entre
  ses consommateurs : chaque instance possède son propre `useMemo`.
- Évaluation recalcule ses variations et leurs scores au remontage. Déterminer
  leur poids avant d’ajouter un cache.
- Vérifier invalidation et consommation mémoire du cache Discovery avec un autre
  historique et avec une session réelle.

## Plan initial proposé le 30 novembre 2026

Périmètre prioritaire : Geometry et Discovery, avec mutualisation des statistiques
du résumé de grille. L’utilisateur retient TanStack Query pour partager les
résultats et demande d’examiner leur exécution côté backend. Les étapes ci-dessous
sont la proposition initiale ; leur implémentation frontend et les ajustements
mesurés sont décrits en tête du document. Aucune migration des calculs vers l’API
n’est réalisée à ce stade.

### 1. Mesurer avant de modifier

- Reproduire première ouverture et retours sur les deux pages, en développement
  puis avec un build de production servi localement.
- Attendre les résultats et graphiques complets, et distinguer chargement du code,
  accès aux données, calcul et rendu. Compter les exécutions des pipelines et
  relever les longues tâches du navigateur.
- Réutiliser ces scénarios pour comparer les changements ; les anciennes mesures
  du handoff ne suffisent pas à établir un gain.

### 2. Préparer et réutiliser les calculs communs

- Préparer une fois les `FeatureVector`, `GeometryDescriptor` et agrégats de
  l’historique, puis les réutiliser entre Géométrie, évaluation et Discovery.
- `buildGeometryDescriptor` contient déjà les features : Géométrie peut en tirer
  `stdDev` sans un deuxième appel à `extractFeatures`.
- `evaluateGrid` reconstruit les descripteurs historiques pour chaque grille et
  à nouveau dans les fenêtres temporelles. Préparer ces données et réutiliser
  les features de la grille constitue une piste concrète de réduction du travail.
- Stabiliser les références dans `useGeometryPage` : la grille « latest » et les
  candidats voisins sont actuellement recréés à chaque rendu, ce qui limite les
  bénéfices des `useMemo` dépendants.
- Conserver les fonctions scientifiques pures. Un historique préparé pour un
  backtest doit correspondre exclusivement à sa fenêtre autorisée : ne jamais
  lui injecter des agrégats ou un modèle ajustés sur des tirages futurs.

### 3. Partager les résultats avec TanStack Query

- Cache en mémoire du navigateur dans un premier temps ; aucune persistance des
  résultats dans localStorage ou IndexedDB prévue à ce stade.
- Statistiques : clé composée de la grille canonique (numéros et étoiles triés),
  de la version de l’historique et de celle du calcul.
- Géométrie : séparer les données communes à l’historique des résultats dépendant
  de la grille de référence et de la règle d’exclusion du tirage de référence.
- Discovery : conserver la requête existante, remplacer l’historique complet dans
  la clé par une empreinte calculée une fois à son chargement. Inclure la
  configuration, la seed et la version de l’algorithme. Une simple longueur ou
  la date du dernier tirage ne détecte pas une correction d’un ancien tirage.
- Fixer explicitement `staleTime` et `gcTime` pour ces requêtes. Une fraîcheur
  infinie n’empêche pas la suppression d’une requête inactive. Prévoir une
  rétention longue des quelques résultats historiques et une rétention bornée
  pour les grilles saisies ; observer la mémoire avant d’étendre le cache.
- « Calculé une fois » signifie ici pour des entrées identiques tant que le cache
  existe. Un rechargement, une éviction ou un nettoyage de session peut nécessiter
  un nouveau calcul. Le cache actuel est propre à chaque navigateur.
- Préserver le nettoyage effectué par `AuthProvider` (`queryClient.clear()`) et
  la protection contre les réponses d’une ancienne session. Toute distinction
  future entre caches publics et privés doit être explicite.
- Zustand reste optionnel pour un besoin réel de conservation d’état d’interface
  entre routes (source, filtres, sélection). Ne pas y dupliquer les résultats déjà
  gérés par TanStack Query ni migrer le contexte de grille sans besoin établi.

### 4. Lazy loading et skeletons

- Charger Geometry et Discovery à la demande via des imports dynamiques et
  `lazy`/`Suspense`, en conservant le layout et le résumé de grille visibles.
- Prévoir un skeleton propre à chaque page, reprenant les dimensions des cartes
  et graphiques, avec `aria-busy`, statut accessible et animations respectant la
  réduction des mouvements.
- Couvrir séparément l’attente du code et celle des résultats. Afficher sans délai
  artificiel les données déjà en cache ; conserver les états vide, erreur et
  réessayer, ainsi que la gestion des erreurs de chargement des modules.
- Le lazy loading reporte le chargement du code ; un skeleton rend l’attente
  visible. Aucun des deux ne réduit à lui seul le coût du calcul ou du rendu SVG.

### 5. Où exécuter les calculs : navigateur ou backend ?

Recommandation à discuter : déplacer en priorité les calculs lourds communs à tous
les utilisateurs vers le backend, notamment le `DiscoveryModel`. PCA, clustering,
bootstrap et densité dépendent de l’historique et de la configuration, pas de la
grille saisie : ils peuvent être calculés une fois par version et servis à tous.
Les petites features propres à une grille peuvent rester locales si leur coût
mesuré est négligeable. Le déplacement de l’évaluation dépendra des mesures et
du besoin de partager ses résultats entre clients.

TanStack Query reste utile dans cette architecture : il met en cache les réponses
de l’API et les partage entre composants du navigateur. Le cache serveur évite,
lui, de recalculer le même modèle pour chaque navigateur. Ce sont deux niveaux
complémentaires, avec des clés et versions cohérentes.

Conditions avant une migration backend :

- Extraire les fonctions nécessaires d’`apps/web/src/analysis/` et le pipeline
  `discoverStructure` dans un package TypeScript partagé lorsque la migration
  sera retenue ; l’API ne doit pas importer directement le code de l’application
  web. Préserver les résultats, les seeds et le contrat `SpatialEmbedding`.
- Choisir la source et la version de l’historique. Le frontend lit encore le CSV,
  tandis que l’API lit PostgreSQL : ne pas afficher des scores ou embeddings issus
  d’un autre historique sans contrat explicite. Définir les réponses versionnées,
  leur disponibilité et le traitement d’une version devenue obsolète.
- Préparer Discovery hors du chemin de chaque requête et dédupliquer les calculs
  concurrents pour une même version. Un calcul CPU synchrone dans un handler
  Fastify bloquerait aussi le serveur ; choisir selon le profil un pré-calcul,
  un worker thread ou un traitement en arrière-plan, puis servir le résultat.
- Décider de la rétention serveur et de sa portée (processus, redémarrages,
  plusieurs instances) avant de promettre un résultat calculé une seule fois.
- Définir l’accès aux analyses, la validation des grilles/configurations et les
  limites de charge. Ne pas rendre les pages publiques dépendantes d’une session
  sans décision produit explicite, ni mélanger données publiques et privées.
- Mesurer aussi le réseau, la sérialisation, la taille des réponses et le rendu :
  déplacer le CPU ne supprime pas tous les coûts de navigation.

Si les calculs restent temporairement dans le navigateur et que le profil confirme
un blocage, envisager un Web Worker pour Discovery, avec gestion des erreurs et
des réponses obsolètes. Une promesse ou une `queryFn` ne déporte pas le calcul
hors du thread principal. Si une migration backend est retenue immédiatement,
éviter de développer ce Worker comme étape intermédiaire sans besoin concret.

### 6. Livraison et validation prévues

Ordre proposé : mesure de référence → choix du lieu d’exécution et du contrat de
données → mutualisation/cache → lazy loading/skeletons → nouvelle mesure.

Fichiers principalement concernés si l’on commence côté frontend :
`features/evaluation/useGridStatistics.ts`, `analysis/scoring/evaluateGrid.ts`,
`features/geometry/useGeometryPage.ts`, `features/discovery/useDiscoveryPage.ts`,
`features/discovery/discoverStructure.ts`, `app/router.tsx`, `app/AppLayout.tsx`,
les deux `Screen` et leurs styles. Ajouter uniquement les fichiers nécessaires
aux requêtes communes et aux skeletons. Une migration backend étendra ce périmètre
aux workspaces partagés et à l’API après définition du contrat.

Critères à vérifier : aucun recalcul du pipeline lors d’un retour avec des entrées
inchangées encore en cache ; même clé pour une grille réordonnée ; nouveau calcul
si historique/configuration/version change ; résultats et seeds inchangés ; aucune
fuite temporelle ; états de chargement et d’erreur accessibles ; navigation restant
utilisable pendant les traitements. Les gains chiffrés restent à mesurer.

Pour l’implémentation, prévoir `pnpm check`, `pnpm lint`, `pnpm test:run`,
`pnpm build` et les parcours E2E pertinents, en respectant toute consigne utilisateur
encore applicable sur l’exécution des tests. La préparation initiale de ce plan
était documentaire ; les contrôles réalisés ensuite figurent en tête du document.

## Vérifications initiales et environnement du 30 novembre 2026

`pnpm check`, `pnpm lint`, `pnpm build` et `git diff --check` ont réussi après les
changements. Les hooks des commits exécutent lint-staged/oxlint, TypeScript et
commitlint. Le build signale toujours un bundle supérieur à 500 ko ; cela ne
prouve pas la cause du ralentissement lors des changements de route.

Les suites unitaires et E2E n’ont pas été lancées : l’utilisateur a demandé de
laisser les tests de côté pour le moment. Des parcours navigateur ponctuels ont
vérifié formulaire, responsive de 320 à 1366 px, tooltips, historique et navigation.

Commandes depuis la racine avec Node 26 et pnpm déclaré dans `package.json` :

```sh
pnpm dev
pnpm check
pnpm lint
pnpm build
```

Un serveur Vite de vérification a été lancé sur
`http://127.0.0.1:5186/evaluation`. Vérifier qu’il tourne encore avant de réutiliser
cette URL. La maquette HTML locale est dans
`artifacts/grille-player-stats-preview.html` (serveur de maquette précédemment sur
le port 5185). Les scripts exploratoires sont dans `/tmp/izeetok-navigation-perf.cjs`,
`/tmp/izeetok-summary-preview.cjs` et `/tmp/izeetok-summary-history.cjs` ; ils ne sont
pas versionnés et peuvent disparaître. Le script navigateur utilise un Chromium
installé localement : ne pas supposer son chemin portable.

Ne pas pousser ni modifier l’historique Git sans autorisation. Continuer à
préserver les composants atomiques et la séparation calculs/présentation.
