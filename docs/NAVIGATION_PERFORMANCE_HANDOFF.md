# Reprise : ralentissements de navigation en local

Date : 30 novembre 2026. Branche : `feat/account-page`.

## Objectif de la prochaine conversation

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

## Vérifications et environnement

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
