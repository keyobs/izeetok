# Consignes pour les agents

## Projet et références

EuroMillions Lab (izeetok) analyse les grilles et tirages comme des objets
mathématiques : features, géométrie, PCA, clustering et backtesting.
**Toutes les combinaisons valides ont la même probabilité théorique.** Ne jamais
présenter un score, une variation ou un modèle comme une capacité prédictive.

Consulter selon la tâche :

- `README.md` : installation, commandes, architecture, API et déploiement actuels.
- `CONTEXT.md` : vocabulaire du domaine (`Grid`, `Draw`, `FeatureVector`,
  `GeometryDescriptor`, `SpatialEmbedding`, `DiscoveryModel`, etc.).
- `docs/AUTH_STRATEGY.md` : contrat du contexte d'authentification, renouvellement,
  concurrence entre onglets et déconnexion.
- `docs/adr/` : décisions et motivations historiques. L'ADR-0001 décrit l'ancien
  choix sans backend ; l'API et les comptes existent désormais. Les ADR-0003 et
  ADR-0004 décrivent l'organisation par feature et la séparation Page/hook/Screen,
  déjà appliquées aux pages d'analyse malgré leur statut historique de migration.
  Le dossier d'accès aux données du frontend s'appelle actuellement `data/`.
- `devdx/` : specs et documents de travail locaux, ignorés par Git ; les lire
  lorsqu'ils sont disponibles et pertinents, sans en faire l'unique référence durable.

Ne pas réintroduire une ancienne architecture sur la seule foi d'un document
historique. Signaler les contradictions utiles à la tâche et demander une
clarification si elles changent une décision métier ou un contrat.

## Méthode de travail

- Lire l'état actuel des fichiers et les usages avant de modifier. Faire des
  modifications ciblées, sans écraser les changements déjà présents de l'utilisateur.
- Pour un travail de code non trivial ou ambigu, présenter l'approche et les
  fichiers concernés avec les modifications prévues. Exécuter ensuite le périmètre
  autorisé sans redemander une validation fichier par fichier.
- Résoudre les choix locaux et réversibles avec les conventions existantes ;
  clarifier les ambiguïtés métier et les décisions difficiles à inverser.
- Garder le changement centré sur la demande. Ne pas créer de dossiers, d'alias,
  de couches ou d'abstractions avant un besoin concret.
- Chaque artifact ou étude de design doit être consultable via une URL locale
  fonctionnelle, communiquée à l'utilisateur ; l'aperçu dans la conversation ne suffit pas.
- Terminer par les fichiers réellement touchés, le comportement obtenu, les
  vérifications réalisées et leurs éventuelles limites.
- `.claude/agents/` et `.agents/workflows/feature.md` décrivent l'outillage Claude.
  Ne pas supposer ces sous-agents ou commandes disponibles dans tous les outils.
  Les skills partagés sont dans `.agents/skills/`.

## Structure et responsabilités

Monorepo **pnpm workspaces + Turborepo**, Node.js **26.x**. Utiliser la version de
pnpm déclarée dans `package.json` et conserver `pnpm-lock.yaml` cohérent.

```text
apps/web/               React 19, TypeScript, Vite, React Router
  src/analysis/         cœur scientifique en TypeScript pur
  src/data/             repositories, lecture et parsing CSV
  src/features/         auth, evaluation, geometry, draws, laboratory, discovery
  src/app/              routeur, layout, configuration React Query
  src/components/       composants génériques réutilisables
  src/providers/        paires Context/Provider transverses
  src/hooks/            hooks transverses
  src/utils/            utilitaires purs
  src/testing/          helpers et configuration des tests
  src/sandbox/spike/    prototype vertical historique
apps/api/               API Fastify, sessions, utilisateurs et tirages
packages/database/      Prisma 7, PostgreSQL, migrations et client partagé
scripts/                outillage du dépôt et manifeste de déploiement
```

- Le cœur `apps/web/src/analysis/` ne dépend ni de React, ni d'une bibliothèque de
  rendu, ni des accès réseau ou stockage. Garder ses calculs testables isolément.
- Les features regroupent leur logique et leur présentation. Pour les pages
  d'analyse, conserver `use<Page>Page.ts` (état, requêtes, calculs, handlers),
  `<Page>Screen.tsx` (vue) et `<Page>Page.tsx` (composition). Appeler le hook une
  seule fois dans la Page ; éviter de dupliquer l'état entre vues.
- Les composants génériques ne portent pas de logique métier.
- `SpatialEmbedding` est le contrat spatial partagé ; les vues ne recalculent pas
  indépendamment les coordonnées et informations déjà fournies par ce contrat.
- Le frontend utilise encore le CSV committé pour les tirages ; l'existence des
  endpoints API n'implique pas qu'une migration de ces lectures ait été faite.

## Conventions de code

- Composants fonctionnels définis en arrow function, avec export par défaut.
  Props décrites par une interface nommée lorsque nécessaire.
- Séparer Context/hook (exports nommés dans `XxxContext.ts` ou `.tsx`) et composant
  Provider (export par défaut dans `XxxProvider.tsx`).
- Utiliser les hooks React via des imports nommés. Préférer `useState` ou
  `useReducer` pour l'état local ; réserver les contextes à l'état réellement partagé.
- Pas de `any` ; valider ou affiner immédiatement les valeurs `unknown` avant usage.
- Commentaires de code en anglais. Imports terminés par un point-virgule ; utiliser
  `import type` pour les types et respecter les extensions des imports existants.
- Imports : styles, bibliothèques, puis types/modèles, accès aux données,
  utilitaires, hooks, providers et composants. Ne pas inventer d'alias d'import :
  les imports internes utilisent actuellement des chemins relatifs.
- Composants `.tsx` en PascalCase ; hooks et utilitaires en camelCase ; tests
  nommés d'après le sujet (`Grid.test.ts`, `AuthProvider.test.tsx`). Styles en
  CSS/SCSS Modules selon la feature.
- Éviter `autoFocus`. Préserver les labels, la navigation clavier et la sémantique
  accessible. Ajouter des `data-testid` stables aux éléments interactifs ou
  observables testés ; suivre les conventions de la feature pour leurs noms.
- Ne pas introduire `FormEvent`/`FormEventHandler` : utiliser le type d'événement
  adapté (`SubmitEvent`, `ChangeEvent` ou `SyntheticEvent`).

## Authentification, API et base de données

- L'état de session partagé appartient au `AuthProvider` racine ; le consommer via
  `useAuth()` (`useAccount()` en est un alias). Les appels authentifiés passent par
  `apiFetch`, qui coordonne le refresh et limite le replay à une tentative.
- Conserver les jetons opaques dans les cookies HttpOnly. Ne jamais les exposer
  dans le JSON, les logs ou le stockage navigateur. Le profil reste en mémoire ;
  les marqueurs non secrets de coordination ne sont pas des jetons.
- Préserver la sérialisation du refresh, la coordination entre onglets et la
  protection contre les réponses d'une ancienne session. Ne pas retenter
  automatiquement un refresh envoyé dont la réponse est incertaine.
- L'API contrôle les autorisations à chaque appel : `isAdmin` côté interface ne
  vaut pas autorisation. Les mutations auth/utilisateur vérifient l'Origin contre
  `CORS_ORIGINS`. Ne pas confondre CORS et contrôle d'accès.
- Valider les entrées et refuser les propriétés non prévues. Ne pas contourner
  les restrictions des routes `/users/me` en acceptant un identifiant arbitraire.
- Modifier le schéma via Prisma et des migrations versionnées ; ne pas éditer le
  client généré. Un build ne doit jamais appliquer de migration à une base.
- Ne pas lire ou afficher de secrets pour documenter une configuration. Utiliser
  les fichiers `.env.example` ; ne jamais committer de fichier contenant des secrets.
- Les `.env` frontend sont à la racine ; voir le README pour les variables API et
  le fallback local `packages/database/.env`. Ne pas modifier ces priorités implicitement.

## Commandes et validation

Exécuter depuis la racine, sauf besoin explicite d'un workspace :

| Commande | Usage |
| --- | --- |
| `pnpm dev` | Serveurs web et API, avec build des dépendances partagées |
| `pnpm check` | Vérification TypeScript des workspaces |
| `pnpm lint` | oxlint sur les workspaces et l'outillage racine |
| `pnpm test:run` | Tests unitaires sans mode watch |
| `pnpm build` | Builds et génération du manifeste de déploiement |
| `pnpm test:e2e` | Parcours navigateur Playwright |
| `pnpm --filter @izeetok/web <commande>` | Cibler le frontend |
| `pnpm --filter @izeetok/api <commande>` | Cibler l'API |
| `pnpm --filter @izeetok/database db:generate` | Régénérer le client Prisma |

- Frontend : Vitest + Testing Library ; API : runner `node:test` via `tsx`.
  Choisir des tests de comportement utiles au changement, sans tests qui recopient
  l'implémentation. Une modification documentaire seule ne demande pas de build.
- Pour un changement de code, lancer les vérifications pertinentes ; les contrôles
  de référence avant livraison sont `pnpm check`, `pnpm lint`, `pnpm test:run` et
  `pnpm build`. Compléter par les E2E si un parcours utilisateur change.
- Préserver les invariants scientifiques : invariance à l'ordre d'une `Grid`,
  distance nulle à soi-même et symétrie, absence de fuite temporelle dans les
  backtests, déterminisme des seeds. Privilégier les helpers purs pour ces tests.
- Les tests d'intégration API sont séparés des tests unitaires et non cachés :
  `pnpm exec turbo run test:integration --filter=@izeetok/api`. Utiliser une base
  de test migrée, fournie par `TEST_DATABASE_URL` ; les tests d'authentification
  effectuent de vraies transactions et nettoient leurs comptes de test.
- Ne pas prétendre qu'un contrôle a réussi s'il n'a pas été exécuté ; préciser les
  blocages d'environnement et les contrôles restants.

## Git et livraison

- `main` est la branche de production, sans commit direct ; `develop` est la
  branche d'intégration. Utiliser des branches `type/slug` pour les features/fixes.
- Commits conventionnels `type(scope): subject`, scope obligatoire. Types autorisés
  dans `commitlint.config.mjs` ; utiliser notamment `doc` pour la documentation.
- Fusion feature → `develop` par merge commit, sans squash ni rebase. Référencer
  les vrais numéros de PR dans le changelog lorsqu'ils existent, sans les inventer.
- Les lectures et vérifications locales ne nécessitent pas de confirmation.
  Ne pas pousser, publier une release, effectuer une action GitHub, supprimer une
  branche ou réécrire l'historique sans autorisation explicite couvrant l'action.
  Ne pas contourner les hooks Git.
- `develop` est déployée sur GitHub Pages ; un déploiement réussi ouvre ou met à
  jour la PR vers `main`, sans fusion automatique. `main` est déployée sur Vercel.
- Le build web sort dans `apps/web/dist`. Vite charge les variables frontend à la
  racine ; GitHub Pages utilise `VITE_BASE_PATH=/izeetok/`. Préserver les chemins
  de base et les entrées d'environnement du cache Turbo lors d'un changement de build.
