# Configuration de référence : Neon, Prisma, GitHub et Vercel

Cette page remplace les propositions précédentes : nous utilisons **un projet
Neon `izeetok`, avec deux branches permanentes `staging` et `production`**.
Le PostgreSQL 18 local reste séparé des bases hébergées.

## 1. Correspondance des environnements

| Usage | Branche Git | Branche Neon | Environnement GitHub | Environnement Vercel de `izeetok-api` |
| --- | --- | --- | --- | --- |
| Staging | `develop` | `staging` | `Preview` | Preview |
| Production | `main` | `production` | `Production` | Production |

GitHub et Vercel ont chacun leurs propres environnements : renseigner une valeur
chez l'un ne la renseigne pas automatiquement chez l'autre. Les environnements
GitHub `Production - izeetok` et `github-pages` gardent leur usage actuel.

## 2. Neon : paramètres et valeurs à récupérer

Dans le projet `izeetok`, conserver ces paramètres :

| Paramètre | `production` | `staging` |
| --- | --- | --- |
| Branche par défaut | Oui | Non |
| Parent | Branche racine existante | `production` |
| Suppression automatique / expiration | Désactivée | Désactivée |
| Compute | Réglages du plan Free | Réglages du plan Free |
| Services nécessaires | Database uniquement | Database uniquement |

Le projet utilise PostgreSQL 18. Conserver la mise en veille automatique du
compute : elle suspend le calcul au repos, sans supprimer la branche ni ses données.
Une branche normale copie initialement l'état de son parent, puis évolue
indépendamment. Les migrations suivantes ne se propagent pas entre branches.

Pour **chaque branche**, ouvrir **Connect** :

1. Sélectionner la bonne branche : `staging` ou `production`.
2. Sélectionner la base existante et son rôle propriétaire. La base par défaut
   s'appelle souvent `neondb` ; la conserver convient. Si une base `izeetok` existe
   déjà, sélectionner celle-ci. Ne pas créer de base supplémentaire pour Prisma.
3. Avec **Connection pooling activé**, copier l'URL PostgreSQL complète.
4. Avec **Connection pooling désactivé**, copier l'URL PostgreSQL complète.

Les deux URL d'une branche doivent cibler la même base. Elles ont des hôtes
similaires, mais l'URL pooled contient `-pooler` dans le nom d'hôte. Conserver les
paramètres fournis par Neon, notamment TLS. Dans les champs de valeur GitHub et
Vercel, coller **seulement l'URL**, sans `psql`, guillemets ni préfixe `DATABASE_URL=`.
L'URL doit contenir le vrai mot de passe fourni par Neon, et non `********` ou un
placeholder. Utiliser le bouton de copie de Neon et conserver cette valeur dans
les champs de configuration prévus, sans la publier dans le code ou le chat.

| Valeur obtenue dans Neon | Destination |
| --- | --- |
| `staging`, pooling activé | Vercel `izeetok-api` → Preview → `DATABASE_URL` |
| `staging`, pooling désactivé | GitHub → Preview → secret `NEON_DIRECT_DATABASE_URL` |
| `production`, pooling activé | Vercel `izeetok-api` → Production → `DATABASE_URL` |
| `production`, pooling désactivé | GitHub → Production → secret `NEON_DIRECT_DATABASE_URL` |

## 3. Prisma et fichiers du projet

**Rien à copier depuis Prisma vers Neon.** Neon héberge PostgreSQL ; Prisma est
l'outil déjà présent dans le dépôt qui crée les tables avec les migrations
versionnées dans `packages/database/prisma/migrations`.

Les exemples Prisma affichés dans la console Neon ne nécessitent ni de réinstaller
Prisma, ni de remplacer nos modèles, ni d'ajouter un compte Prisma. Le workflow
transmet déjà `NEON_DIRECT_DATABASE_URL` à la commande Prisma sous le nom
`DATABASE_URL`, attendu par `packages/database/prisma7.config.ts`.

| Fichier | Ce qu'il contient pour cette installation |
| --- | --- |
| `.env` à la racine | Variables frontend locales ; aucune URL PostgreSQL Neon à ajouter |
| `packages/database/.env` | Connexion PostgreSQL **locale** existante sur le port `5733` |
| `apps/api/.env`, s'il existe | Configuration API locale ; prioritaire sur le fallback database |
| `packages/database/prisma7.config.ts` | Configuration Prisma existante, sans identifiant hébergé à coller |
| `packages/database/prisma/` | Schéma et migrations existants, conservés |
| `neon.ts`, s'il existe | Configuration de l'outillage Neon ; aucun secret à coller, non utilisé par ce workflow |

Il n'est pas nécessaire de modifier les `.env` locaux pour le déploiement : les
connexions hébergées se renseignent directement dans GitHub et Vercel. Les
variables de processus gardent priorité ; en production, l'API ne charge pas les
`.env` locaux. Ne jamais placer un identifiant de base dans une variable `VITE_*`.

## 4. GitHub : où renseigner chaque valeur

Dans le dépôt **Settings → Environments → Preview**, renseigner :

| Nom exact | Type GitHub | Valeur |
| --- | --- | --- |
| `NEON_DIRECT_DATABASE_URL` | Environment secret | URL **directe de staging**, depuis Neon |
| `VERCEL_TOKEN` | Environment secret | Jeton Vercel autorisé à déployer `izeetok-api` |
| `VERCEL_ORG_ID` | Environment variable | Identifiant du compte/team Vercel |
| `VERCEL_PROJECT_ID_API` | Environment variable | Project ID du projet Vercel **`izeetok-api`** |

Dans **Settings → Environments → Production**, renseigner les mêmes noms :

- `NEON_DIRECT_DATABASE_URL` reçoit l'URL **directe de production**.
- Les trois paramètres Vercel peuvent être identiques : nous utilisons le même
  projet API Vercel, avec deux environnements.

Pour trouver les valeurs Vercel :

- **Project ID** : Vercel → `izeetok-api` → Settings → General.
- **Account/Team ID** : Settings du compte/team propriétaire du projet Vercel.
- **Token** : Account Settings → Tokens ; créer un jeton ayant accès au compte/team
  qui possède le projet API, puis copier sa valeur dans GitHub.

Le jeton et les deux identifiants peuvent aussi être renseignés au niveau du
repository lorsqu'ils sont communs. Les deux URL Neon restent spécifiques aux
environnements. Ne pas remplacer un identifiant existant du frontend par celui
de l'API : le workflow lit précisément `VERCEL_PROJECT_ID_API`.

Vérifier que les règles des environnements autorisent `develop` dans `Preview`
et `main` dans `Production`.

Deux réglages supplémentaires sont facultatifs :

| Nom | Type et emplacement | Usage |
| --- | --- | --- |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | Secret de l'environnement concerné | Autoriser le contrôle de santé si Vercel protège l'URL de déploiement |
| `VERCEL_API_STAGING_DOMAIN` | Variable de `Preview` | Alias staging stable, sans `https://`, par exemple `izeetok-api-staging.vercel.app` |

Le workflow utilise automatiquement `GITHUB_TOKEN` avec `packages: read` pour
installer les paquets privés GitHub. Aucun secret `GITHUB_TOKEN` manuel à créer ;
le repository doit avoir accès à ces paquets.

## 5. Vercel : configurer le projet API

Dans **`izeetok-api` → Settings → Environment Variables** :

Cliquer **Add Environment Variable**. Dans **Key / Name**, saisir `DATABASE_URL`
en majuscules. Dans **Value**, coller l'URL complète de la branche Neon concernée,
mot de passe inclus, avec Connection pooling activé. Dans **Environment**, cocher
uniquement **Preview** pour staging, puis **Save**. Refaire l'opération avec
l'URL de production et uniquement **Production** coché. `DATABASE_URL` est une
variable à créer dans cette interface, pas un réglage Neon à rechercher.

| Nom exact | Preview | Production |
| --- | --- | --- |
| `DATABASE_URL` | URL Neon **pooled de staging** | URL Neon **pooled de production** |
| `CORS_ORIGINS` | `https://keyobs.github.io` pour les analyses publiques de GitHub Pages ; ajouter les autres origines staging exactes si utilisées | `https://izeetok.vercel.app` si c'est le domaine actuel du frontend |
| `NODE_ENV` | `production` | `production` |
| `NODE_AUTH_TOKEN` | Jeton GitHub Packages avec accès en lecture aux paquets privés | Même besoin |

Créer deux entrées `DATABASE_URL` distinctes, chacune avec le bon environnement
sélectionné. Pour les valeurs identiques, sélectionner Preview et Production
ensemble convient. Les origines CORS sont séparées par des virgules, sans chemin
ni slash final. Ajouter les domaines frontend personnalisés s'ils existent.

`NODE_AUTH_TOKEN` vient de GitHub et sert aux dépendances privées ; `VERCEL_TOKEN`
vient de Vercel et sert au déploiement. Ces jetons ont des usages différents.

Conserver ces paramètres de build pour le projet API :

| Paramètre | Valeur |
| --- | --- |
| Root Directory | `apps/api` |
| Include source files outside Root Directory | Activé |
| Framework | Fastify |
| Node.js | 26.x |
| Build et Install Commands | Définies dans `apps/api/vercel.json` |
| Output Directory | Valeur par défaut du framework, sans override statique `dist` |

`apps/api/vercel.json` désactive les déploiements Git natifs de l'API : GitHub
Actions les pilote. Cette configuration doit être présente sur les branches
concernées pour prendre effet. Le projet frontend **`izeetok`** conserve son
intégration Git et le `vercel.json` racine. Aucune URL Neon à ajouter au frontend.

Le raccordement frontend `/api/*` et la variable `VITE_API_URL` de GitHub Pages
restent à configurer séparément : ce workflow ne change pas le routage frontend.
Les analyses publiques depuis Pages n'utilisent pas les cookies ; pour les
comptes, privilégier le proxy de même origine sur Vercel.

Si le frontend staging appelle l'API sans authentification Vercel, son URL doit
être accessible publiquement. Le bypass optionnel ci-dessus autorise uniquement
le contrôle de santé du workflow et ne doit pas être ajouté au frontend.

### Débloquer le contrôle de santé protégé par Vercel

Si le run échoue dans **Check database readiness** avec `Protected by Vercel
Authentication`, Vercel a renvoyé sa page de protection à la place du JSON API.
Cela ne signale pas une erreur Prisma ni un CSV invalide.

Pour conserver cette protection tout en autorisant le workflow :

1. Dans Vercel, ouvrir le projet **`izeetok-api`**, puis **Settings → Deployment
   Protection → Protection Bypass for Automation**.
2. Créer un secret de bypass pour la CI et copier sa valeur.
3. Dans GitHub, ouvrir le dépôt, **Settings → Environments → Preview → Add
   environment secret**.
4. Nom : **`VERCEL_AUTOMATION_BYPASS_SECRET`**. Valeur : le secret Vercel copié.
5. Ajouter le même secret dans l'environnement GitHub **Production** si les URL
   de déploiement de production sont également protégées.
6. Relancer le workflow. Il transmet cette valeur par le header
   `x-vercel-protection-bypass` pour le contrôle de santé.

Ce secret est distinct de `VERCEL_TOKEN` et n'est pas une URL Neon. Ne pas le
mettre dans une variable frontend `VITE_*`. La CI peut ainsi vérifier une API
protégée ; rendre l'API accessible aux visiteurs de staging est un réglage
d'accès séparé, à effectuer avant de raccorder le frontend public.

## 6. Créer les tables et importer les tirages

Une fois les valeurs GitHub et Vercel renseignées :

1. Commiter et livrer les fichiers du workflow sur les branches concernées.
   `.github/workflows/deploy-api.yml` doit aussi être présent sur la **branche
   par défaut du dépôt**, ici `main`, avec son bloc `workflow_dispatch`.
2. Ouvrir le dépôt GitHub, cliquer **Actions**, puis **Deploy API to Vercel** dans
   la barre latérale gauche. Rester sur la liste des runs, pas sur un run existant.
3. Au-dessus de la liste, cliquer le bouton **Run workflow** à droite. Dans le
   panneau déroulant qui apparaît, sélectionner **Branch: develop**.
4. **Dans ce même panneau**, cocher **Import the committed official draw CSV after
   migrations**. C'est l'input `initialize_draws` du lancement manuel : il n'existe
   pas sur la page d'un run déclenché par un push, ni dans **Re-run jobs**.
5. Lancer. Le workflow teste, construit, crée les tables avec `prisma migrate deploy`,
   importe le CSV, déploie l'API et vérifie `/health/ready`.
6. Vérifier également `/analysis/history` sur l'URL indiquée dans le résumé du job.
7. Après validation de staging, répéter sur **`main`** pour initialiser production.

Il n'y a pas de commande SQL à copier dans Neon. Les pushes habituels appliquent
les migrations en attente, sans réimporter le CSV. Le lancement manuel permet de
réimporter plus tard les nouveaux tirages officiels de façon idempotente.

Si **Run workflow** est absent, vérifier la présence du fichier et de
`workflow_dispatch` sur `main`, ainsi que les droits d'écriture sur le dépôt.
Un push sur `develop` déclenche le déploiement mais laisse l'import CSV désactivé.
**Re-run jobs** conserve le type d'événement initial : relancer un run issu d'un
push n'active donc pas l'import. Une fois le lancement manuel disponible, la CLI
GitHub permet également de demander explicitement l'initialisation :

```sh
gh workflow run deploy-api.yml --ref develop -f initialize_draws=true
```

Les workflows API sont sérialisés par branche. Un échec de build, migration ou
import arrête la suite. Les migrations ne sont pas annulées automatiquement si
le déploiement ou le contrôle de santé échoue ensuite. La production reçoit ses
alias lors du déploiement ; l'alias staging optionnel est affecté après le contrôle
de santé. Le frontend reste livré indépendamment de cette API : les versions
doivent rester compatibles pendant les deux livraisons.

## Références

- [Branches Neon](https://neon.com/docs/manage/branches)
- [Prisma et Neon : connexions pooled et directes](https://neon.com/docs/guides/prisma)
- [Variables d'environnement Vercel](https://vercel.com/docs/environment-variables)
- [Fastify sur Vercel](https://vercel.com/docs/frameworks/backend/fastify)
- [Builds Vercel dans la CI](https://vercel.com/docs/cli/build)
- [Désactivation des déploiements Git natifs](https://vercel.com/docs/project-configuration/git-configuration)
- [Bypass Vercel pour la CI](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation)
- [Lancement manuel GitHub Actions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
