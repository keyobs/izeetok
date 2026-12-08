# Crawler des tirages EuroMillions

Document de cadrage créé le 3 décembre 2026. À maintenir au fil des décisions
et de l'implémentation.

**Statut : worker de collecte implémenté le 4 décembre 2026 ; raccordement BDD,
contrôleur et déploiement Vercel à réaliser.** Les propositions futures sont
distinguées du comportement livré ci-dessous.

## Première livraison : worker de collecte

Code dans `apps/automation/` : Node.js 26, TypeScript, `fetch`, Cheerio et
validation de grille partagée depuis `@izeetok/analysis`. C'est une application
exécutable ; `packages/` reste réservé au code partagé.

- CLI `collect --once --date YYYY-MM-DD`, rejeu `--html <chemin> --date ...`,
  et processus permanent `start` avec créneaux configurables et arrêt SIGTERM.
- Source HTTP brute confirmée sur la page du 1 décembre 2026 : grille visible
  `#result-grid-1` et données JSON React Flight embarquées. Décodage JSON sans
  exécution des scripts. L'`externalId` officiel `26096` est disponible.
- Date vérifiée dans le titre du tirage et les données embarquées ; grille
  complète et cohérente exigée avant émission d'un résultat JSON `fdj-html`.
- Les réponses 404 ou grilles incomplètes restent en attente ; les 429/5xx et
  erreurs réseau sont retentées de façon bornée en respectant `Retry-After`.
  Redirections limitées à FDJ, réponses HTML bornées, créneau strictement borné.
- Tests avec un extrait réduit de la page réelle, horloge et réseau simulés.
- Configuration effective : `apps/automation/.env.example`. `collect` et `start`
  chargent uniquement le `.env` local à ce workspace, sans changer l'API/web.

Cette livraison ne crée aucun `Draw` en BDD : elle retourne un `CollectedDraw`
avec la provenance HTML, distinct du contrat partagé `Draw`. Le moteur partagé
d'import reste à extraire, ainsi que l'audit durable et la reprise persistante.
La session est dédupliquée uniquement dans la mémoire du processus ; un
redémarrage peut réémettre le même résultat. Aucun déploiement ni contrôleur
de scaling n'est livré à cette étape.

Commandes et codes de sortie : voir le [README](../README.md#draw-collection-worker).

Validation de cette livraison : 17 tests du worker réussis ; collecte HTTP réelle
du tirage `26096` réussie ; `pnpm check`, `pnpm lint` et `pnpm build` réussis.
Le lancement global `pnpm test:run` a rencontré un `EPERM` dans le test existant
d'entrypoint API (création de sous-processus interdite dans le sandbox). Les
48 tests API ont ensuite réussi hors sandbox ; les tests frontend ont également
réussi. Aucun parcours frontend ni accès BDD n'est modifié par cette livraison.

## Objectif et périmètre

Créer dans ce monorepo un robot qui récupère automatiquement les informations
officielles EuroMillions pour maintenir le site à jour. La première collecte
concerne les nouveaux tirages : les découvrir sur Internet, puis les ajouter à
PostgreSQL. Elle doit aussi pouvoir rattraper une interruption et identifier des
corrections de tirages déjà importés.

Une seconde étape permettra de récupérer les sommes annoncées à gagner pour les
prochains tirages. L'affiliation FDJ et la recherche d'un éventuel accès partenaire
sont reportées ; elles ne conditionnent pas le travail sur le crawler.

Le crawler collecte des faits historiques. Toutes les combinaisons valides ont
la même probabilité théorique ; cette collecte ne fournit aucune capacité
prédictive.

Le périmètre initial du robot couvre la découverte, le téléchargement, la
validation, l'import des tirages et le bilan d'exécution. L'interface
d'administration et les sommes annoncées sont hors de cette première livraison.

Vérification du code le 4 décembre 2026 : les pages d'analyse lisent déjà
l'historique via `useDraws()` et `/analysis/history`. Le chantier frontend restant
concerne le rafraîchissement automatique du cache et la validation du parcours
complet, sans rechargement ni redéploiement du site.

## Livraisons successives

1. **Collecte des tirages** : découverte sur la source officielle, import
   idempotent et bilan. Validation manuelle avant activation de la planification.
2. **Actualisation du site** : compléter le rafraîchissement des lectures API
   déjà présentes, en conservant la cohérence des révisions utilisées dans les
   analyses. Les nouveaux tirages doivent devenir visibles sans modifier ni
   redéployer le CSV committé.
3. **Collecte des sommes annoncées** : ajout d'une collecte dédiée quand celle
   des tirages est opérationnelle. Source, fréquence et stockage seront précisés
   à cette étape.

### Extension future : sommes annoncées à gagner

Une annonce porte sur un prochain tirage et peut évoluer avant sa tenue. Elle
doit être distinguée du résultat officiel et des sommes effectivement gagnées
ou distribuées. Ne pas créer un faux `Draw` avec des numéros inconnus pour la
stocker, ni assimiler automatiquement cette annonce au champ `Draw.jackpot`,
dont le sens devra être clarifié avant utilisation.

Prévoir lors du cadrage de cette collecte :

- le jeu et la date du tirage concerné ;
- le montant exact, sa devise et les qualificatifs publiés par la source
  (estimation, garantie, montant à partager) ;
- l'URL source et l'instant de collecte ;
- le remplacement d'une annonce par une version plus récente et son expiration
  après le tirage ;
- l'affichage d'une information datée, sans présenter une ancienne annonce comme
  celle du prochain tirage.

Les montants seront représentés sans flottants monétaires. Le modèle durable
sera défini au moment de l'implémentation, avec migration Prisma si nécessaire.
Les annonces ne font pas partie de la révision de l'historique des résultats et
ne doivent pas invalider les analyses lorsqu'un montant annoncé change.

## État actuel du repo

- `apps/api/src/draws/importDraws.ts` fournit le moteur d'import CSV : ajouts,
  corrections, conservation des tirages absents du fichier, transaction et
  verrou PostgreSQL partagé entre processus.
- L'import met également à jour le catalogue des grilles et publie une révision
  de l'historique officiel dans `OfficialHistorySnapshot`.
- `apps/api/src/draws/importDrawsCli.ts` accepte un chemin CSV ; sans argument,
  il utilise `apps/web/public/results/euromillions_202002.csv`.
- `packages/analysis/src/draw/parseFdjCsv.ts` valide les identifiants, dates,
  doublons et grilles. Son format actuel attend quatre colonnes FDJ :
  `annee_numero_de_tirage`, `date_de_tirage`,
  `boules_gagnantes_en_ordre_croissant`,
  `etoiles_gagnantes_en_ordre_croissant`.
- `ImportRun` trace les imports, leurs statuts, compteurs et erreurs. Il ne trace
  pas actuellement les échecs de découverte ou de téléchargement précédant
  l'appel au moteur d'import.
- `.github/workflows/deploy-api.yml` permet un import manuel du CSV committé,
  couplé au déploiement. Ce n'est pas un crawler.
- Le frontend actif utilise `useDraws()` → `loadOfficialHistory()` →
  `/analysis/history`. `drawRepositoryInstance.ts` déclare encore un repository
  CSV, mais aucun consommateur actif n'a été trouvé dans le code examiné.
  `staleTime: 60_000` rend les données périmées après une minute ; il ne déclenche
  pas à lui seul une requête périodique.

Références : [README](../README.md), [modèle du domaine](../CONTEXT.md),
[déploiement API](API_DEPLOYMENT.md).

## Source et découverte

**Décision du 4 décembre 2026 : surveiller la page de résultat datée FDJ pour
récupérer la combinaison dès sa publication.** Les archives ZIP ne sont plus la
source principale de cette collecte. Elles peuvent servir ultérieurement au
rattrapage ou à la réconciliation des corrections, sans retarder l'import du soir.

Modèle d'URL :

```text
https://www.fdj.fr/jeux-de-tirage/euromillions-my-million/resultats/{jour}-{JJ}-{mois}-{AAAA}
```

[Exemple officiel du 1 décembre 2026](https://www.fdj.fr/jeux-de-tirage/euromillions-my-million/resultats/mardi-01-decembre-2026).
La date doit être construite en français, avec jour sur deux chiffres et mois
sans accent (`fevrier`, `aout`, `decembre`), à partir de la date cible en
`Europe/Paris`. Tester les douze mois et les changements d'année.

Lors de la consultation du 4 décembre 2026, l'outil web expose sur cette page une
date et une combinaison complète. Cela ne prouve ni leur présence dans le HTML
brut d'une requête `fetch`, ni le délai de première publication. Une récupération
HTTP directe autorisée a ensuite confirmé le HTML brut pendant l'implémentation
du worker : les sélecteurs et données utilisés sont décrits dans la première
livraison. Le délai de première publication reste à mesurer en situation réelle.

### Surveillance de publication

Calendrier fourni par l'utilisateur : mardi et vendredi soir, tirage vers 21 h 05,
combinaison complète attendue vers 21 h 15–21 h 20, heure de Paris. Ces heures sont
les hypothèses de configuration ; elles ne constituent pas une garantie FDJ.

Proposition initiale :

1. Démarrer à 21 h 10 les jours configurés, construire l'URL de la date cible et
   lancer une requête à la fois toutes les 30 secondes.
2. Extraire uniquement le bloc résultat ou ses données structurées associées.
   Ne pas chercher sept nombres arbitraires dans toute la page : elle contient
   aussi des dates, montants, résultats précédents et annonces du prochain tirage.
3. Vérifier la date effective du résultat, les cinq numéros distincts (1–50), les
   deux étoiles distinctes (1–12), et la cohérence de l'identifiant si disponible.
   Un HTTP 200 ou la présence de la page ne suffit pas à déclarer le résultat publié.
4. Traiter un 404 de prépublication ou une combinaison incomplète comme une
   attente normale pendant la fenêtre. Une redirection vers une autre date
   n'autorise jamais l'import du résultat précédent comme celui du jour.
5. Dès qu'une combinaison complète est validée, l'importer transactionnellement
   et arrêter la surveillance rapide de ce tirage après confirmation du succès.
6. Si le résultat manque encore à 22 h 00, terminer avec un statut explicite et
   une alerte ; permettre une reprise manuelle et un rattrapage configurable.

Les réponses 429 respectent `Retry-After` ; les erreurs réseau et 5xx déclenchent
une attente progressive bornée. Aucun chevauchement de requêtes ni contournement
d'un refus d'accès. Une erreur de format est distincte d'un résultat pas encore
publié. Prévoir une relecture différée pour les corrections après le premier
import ; son délai reste à choisir.

Un éventuel flux partenaire FDJ pourra remplacer cette extraction plus tard.
L'affiliation reste reportée et ne conditionne pas la première version.

## Stack et architecture proposées

**Recommandation : Node.js 26 + TypeScript, `fetch` natif, Cheerio pour le HTML,
Prisma/PostgreSQL et tests `node:test` via `tsx`.** Conserver les workspaces pnpm
et Turborepo ; application dans `apps/automation/`.

Le besoin est une lecture réseau périodique d'une seule page, pas un calcul
intensif : la latence de publication, la cadence et le démarrage du worker
conditionnent davantage la rapidité que le langage. Aucun benchmark ne permet
ici d'affirmer qu'une stack est la plus rapide dans l'absolu.

Cheerio analyse le HTML sans lancer de navigateur ni exécuter JavaScript :
[documentation officielle](https://cheerio.js.org/docs/intro/).
`fetch` est disponible dans Node.js :
[documentation officielle](https://nodejs.org/api/globals.html#fetch).
Si le prototype montre que la combinaison nécessite un rendu JavaScript,
évaluer Playwright ou les données structurées effectivement livrées à la page.
Un appel interne observé ne sera pas présenté comme une API partenaire garantie.

```text
Ordonnanceur → worker dans la fenêtre de publication
                     ↓
             page FDJ de la date cible
                     ↓
             extraction + validation
                     ↓
          moteur d'import partagé de Draw[]
                     ↓
          Draw + catalogue + snapshot → API → site
```

Extraire le moteur existant vers un package partagé, nom proposé
`packages/draw-import/`. Séparer le parsing CSV de l'import de données validées :
la CLI CSV et le crawler HTML doivent appeler la même fonction transactionnelle,
sans fabriquer un CSV à partir du HTML. Examiner aussi `ensureCatalogueGrids`
avant l'extraction ; ne pas dupliquer catalogue et publication des snapshots.

L'extraction confirme que la page expose l'identifiant officiel FDJ réutilisé
par le CSV (`externalId`). Le worker le conserve ; il refuse un résultat complet
sans identifiant valide. Ne pas inventer un identifiant incompatible avec les
imports CSV si le format de la source change.
La provenance HTML devra également être représentée explicitement, en préservant
les contrats `Draw`, DTO et révision existants.

### Exécution

**Décision du 4 décembre 2026 : conserver l'hébergement applicatif sur Vercel
dans un premier temps**, pour le frontend, l'API et le crawler. La base PostgreSQL
existante est conservée. Aucun hébergeur de worker supplémentaire n'est prévu
pour cette première version.

Option privilégiée à valider : un [Vercel Daemon](https://vercel.com/docs/daemons)
Node.js, empaqueté dans un conteneur depuis `apps/automation/`. Pour Hobby,
proposer zéro instance hors créneau et une instance pendant la session, pilotée
par une fonction de contrôle planifiée (étude ci-dessous). Le programme gère la
fenêtre de collecte en `Europe/Paris`. Terminer simplement le processus ne
suffit pas à arrêter les ressources : Vercel redémarre un daemon qui se termine.

Selon la documentation consultée lors du cadrage, les Daemons sont en bêta
publique, limités aux déploiements Production ; la mémoire provisionnée est
comptabilisée même pendant l'attente. Vérifier avant implémentation les quotas,
le coût, les régions et la disponibilité sur le compte Vercel cible. L'hébergement
Vercel est acté ; le mécanisme Daemon reste une proposition technique.

Prévoir une seule instance initiale, la reprise après redémarrage au milieu d'une
fenêtre, l'arrêt propre sur `SIGTERM` et l'idempotence des imports même pendant un
remplacement de déploiement. Valider localement et sur une base de test avant
l'activation : ne pas compter sur un daemon en Preview pendant la bêta. Une
exécution isolée en simulation permettra de vérifier la collecte sans écriture.

Ne pas placer la boucle de surveillance de 50 minutes dans une requête HTTP
Fastify/Vercel Function. Si les Daemons ne conviennent pas au compte ou au budget,
réévaluer un mécanisme Vercel par étapes courtes avant d'envisager un autre
hébergeur ; documenter alors les conséquences sur la cadence de 30 secondes.

GitHub Actions reste utile pour les tests, le déploiement et les relances
manuelles. Ses exécutions planifiées peuvent être retardées ; ce n'est pas le
premier choix pour démarrer à l'heure la surveillance :
[documentation GitHub](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

L'application accèderait directement à la base avec Prisma, sans endpoint public
d'écriture ni migration au démarrage. La CLI actuelle resterait utilisable.
Les collectes futures d'annonces auront leurs validations et bilans distincts ;
leur échec n'annulera pas un import de tirages réussi. Ne pas créer de framework
générique avant un besoin concret.

### Vérification Vercel du 4 décembre 2026

Vérification de la documentation publique ; aucun accès au compte Vercel ni à
sa consommation réelle. Prix en USD hors taxes, susceptibles d'évoluer.

- **Stack compatible** : Node.js 26 figure parmi les versions Functions
  disponibles. Pour un Daemon, le runtime provient de notre image Linux amd64
  (`node:26` proposé), avec compilation TypeScript et installation pnpm pendant
  le build. `fetch`, Cheerio et le client Prisma avec `@prisma/adapter-pg` du
  repo s'exécutent dans ce processus Node. Cette compatibilité d'architecture
  ne remplace pas un build et un test de connexion du conteneur.
- **Daemon Hobby** : minimum 1 Gio par instance ; quotas partagés par équipe de
  5 heures CPU actives et 420 Go-heures mémoire par mois. La mémoire compte aussi
  pendant l'attente. Une instance de 1 Gio consomme donc le quota mémoire en
  environ 17,5 jours continus ; Vercel arrête les Daemons à épuisement du quota.
  Un Daemon toujours actif n'est pas une solution mensuelle viable sur Hobby.
- **Daemon Pro** : abonnement de 20 $/mois avec un siège de déploiement et 20 $
  de crédit d'usage partagé. Tarifs de départ affichés : 0,0212 $/Go-heure mémoire
  et 0,128 $/heure CPU active. Exemple indicatif sur 30 jours : une instance
  de 1 Gio toujours active représente environ 15,26 $ de mémoire, avant CPU,
  registre d'images, transferts, builds et variations régionales. Ce montant
  consomme le crédit disponible ; ce n'est pas automatiquement 15,26 $ ajoutés
  à l'abonnement. Frontend et API consomment aussi ce crédit.
- **Restrictions Daemons** : bêta, Production uniquement, conteneur obligatoire,
  stockage local éphémère, pas de trafic HTTP/TCP entrant public. Une fenêtre
  de surveillance de 50 minutes est compatible avec ce modèle de processus.
- **Alternative par fonctions courtes** : les Cron Jobs historiques Pro ont
  une cadence minimale d'une minute. Les nouveaux Schedules (bêta) proposent
  `Europe/Paris`, une cadence d'une minute sur Pro et une fenêtre de décalage
  minimale d'une minute. Sur Hobby, Schedules est limité à une cadence de
  15 minutes avec un décalage de 15 minutes ; les anciens Cron Jobs sont limités
  à une fois par jour avec une précision horaire. Aucun de ces déclencheurs ne
  garantit directement une cadence de 30 secondes. Une orchestration durable
  ou un traitement borné en plusieurs étapes demanderait un prototype distinct.

Conclusion rectifiée après étude : un Daemon permanent est incompatible avec
le quota mensuel Hobby, mais un Daemon activé seulement autour des tirages est
techniquement envisageable sur Hobby. Pro n'est pas requis par la cadence de
30 secondes elle-même. La proposition détaillée et ses limites suivent.

Sources officielles : [runtime Node](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions),
[Daemons](https://vercel.com/docs/daemons),
[limites Daemons](https://vercel.com/docs/daemons/limits),
[tarifs](https://vercel.com/pricing),
[offre Pro](https://vercel.com/docs/plans/pro-plan),
[limites Schedules](https://vercel.com/docs/schedules/limits),
[Cron Jobs historiques](https://vercel.com/docs/cron-jobs/usage-and-pricing).

### Étude : Daemon intermittent sur Hobby

**Conclusion documentaire du 4 décembre 2026 : faisable sous réserve d'un
prototype sur le compte cible.** Aucun appel authentifié, déploiement, changement
d'instances ou achat n'a été exécuté pendant cette étude.

#### Capacités confirmées

- Vercel accepte zéro instance pour arrêter un Daemon et conserve sa configuration.
  Les overrides de mise à l'échelle persistent entre les déploiements.
- Une API REST permet de modifier le nombre d'instances sans redéploiement :
  `PUT /v1/projects/{idOrName}/daemons/{daemonName}/instances`.
  Son accès requiert un jeton et les droits de modification du projet.
- Schedules sur Hobby autorise une cadence de 15 minutes, avec une fenêtre de
  décalage de 15 minutes, et le fuseau `Europe/Paris`. Cette limite concerne le
  démarrage de la fonction de contrôle, pas la boucle du Daemon déjà actif.
- Hobby autorise 5 000 exécutions Schedules par période. Un contrôle toutes les
  15 minutes représente au plus 2 976 exécutions sur 31 jours, avant relances
  et autres schedules de l'équipe.

#### Proposition d'exploitation

1. Déclarer une seule région, 1 Gio et zéro instance par défaut. Déployer l'image
   sans activer la collecte immédiatement.
2. Exécuter une fonction de contrôle courte toutes les 15 minutes. Elle calcule
   l'état désiré à partir de l'heure réelle en `Europe/Paris`, de la configuration
   et du résultat de la session en BDD. Elle compare l'état courant à l'état
   désiré avant d'appeler l'API Vercel.
3. Le mardi et le vendredi, viser une mise en route dès 20 h 30 pour absorber le
   décalage de 15 minutes et le démarrage du conteneur avant la collecte à
   21 h 10. C'est une marge opérationnelle, pas une garantie de démarrage : les
   exécutions retardées ou manquées restent possibles.
4. Le Daemon attend 21 h 10, puis vérifie la page FDJ toutes les 30 secondes.
   Après import confirmé, il marque la session terminée et cesse les requêtes.
5. Au contrôle suivant, si la session est terminée ou s'il est au moins 22 h 00,
   remettre toutes les régions à zéro. Un contrôle retardé peut laisser la
   mémoire provisionnée jusqu'à environ 22 h 15 en fonctionnement nominal.
6. Continuer les contrôles hors créneau pour rattraper un échec d'arrêt. Ne jamais
   démarrer une ancienne session parce qu'un événement de planification arrive
   en retard ; calculer le calendrier à partir de l'heure effective.

La fonction de contrôle doit être sérialisée par projet pour éviter qu'un ancien
appel de démarrage se termine après un appel d'arrêt. Les reprises et doubles
livraisons doivent être idempotentes. Lire la fin de session en BDD évite de
redémarrer le robot après un import déjà réussi. La limite 22 h 00 borne les
requêtes FDJ même si le contrôle d'arrêt est momentanément indisponible.

#### Budget indicatif

À 1 Gio, dix sessions mensuelles de 20 h 30 à 22 h 15 représentent au plus
17,5 Go-heures mémoire dans ce scénario nominal, soit environ 4,2 % des 420
Go-heures incluses. Un arrêt après publication réduit cette estimation.
Le temps d'attente n'est pas du CPU actif ; le quota de 5 heures CPU doit
néanmoins être mesuré, notamment avec parsing, chiffrement et éventuels retries.

Les Daemons Hobby ne sont pas facturés à l'usage dans les limites documentées.
Cela ne garantit pas un coût global nul : vérifier aussi fonctions de contrôle,
builds, registre d'images, transferts et quotas déjà consommés par l'équipe,
ainsi que la base PostgreSQL existante. Il n'y a pas d'abonnement Pro requis par
ce mécanisme selon la documentation consultée.

#### Points à valider avant activation

- Disponibilité réelle de Daemons et Schedules en bêta sur le compte Hobby.
- Corps exact de l'appel API, droits du jeton et comportement des overrides à
  zéro : la page REST expose l'endpoint, mais son exemple de corps est générique.
- Temps de démarrage mesuré et transition 0 → 1 → 0 ; vérifier après arrêt
  l'absence d'instances et l'arrêt de la consommation mémoire.
- Reprise après crash, erreur de scaling, déploiement pendant la session,
  doublons et déclenchements retardés, avec horloge simulée été/hiver.
- Protection de la fonction de contrôle et jeton Vercel côté serveur uniquement,
  limité au périmètre disponible. Ne jamais le placer dans `VITE_*` ou les logs.
- Autorisation de l'usage prévu au regard des conditions Hobby, à revoir en
  particulier si l'affiliation et la monétisation deviennent effectives ; cette
  étude technique n'établit pas l'éligibilité contractuelle du site.

Recommandation proposée : tester d'abord ce Daemon intermittent sur Hobby,
avec un contrôle indépendant de démarrage et d'arrêt. Conserver Pro comme option
si les quotas partagés, les contraintes de bêta ou les conditions du compte
l'exigent. Ne pas assimiler cette faisabilité documentaire à un test en production.

Sources : [gestion et arrêt des Daemons](https://vercel.com/docs/daemons/managing-daemons),
[API de scaling](https://vercel.com/docs/rest-api/daemons/override-a-project-daemon-s-instance-counts),
[quotas Daemons](https://vercel.com/docs/daemons/limits),
[limites Schedules](https://vercel.com/docs/schedules/limits),
[décalage et fuseaux Schedules](https://vercel.com/docs/schedules/concepts).

## Paramètres envisagés

Noms et valeurs ci-dessous proposés pour la V1, à confirmer avant implémentation.
Les options CLI auraient priorité sur les valeurs de configuration non secrètes.
Les paramètres réseau et horaires sont désormais implémentés dans le worker ;
le template effectif utilise `{date}` pour le slug français complet. `--once`,
`--date` et `--html` sont disponibles. `--dry-run`, `--csv`, `DATABASE_URL` et le
rattrapage persistant restent des propositions pour le raccordement à l'import.

| Paramètre | Proposition | Rôle |
| --- | --- | --- |
| `DATABASE_URL` | Secret injecté par environnement | Base cible ; nécessaire uniquement pour les opérations BDD |
| `FDJ_RESULTS_URL_TEMPLATE` | Modèle de page datée ci-dessus | Source principale |
| `CRAWLER_TIMEZONE` | `Europe/Paris` | Calendrier local, changements été/hiver compris |
| `CRAWLER_DRAW_DAYS` | `tuesday,friday` | Jours surveillés |
| `CRAWLER_WINDOW_START` | `21:10` | Début de surveillance |
| `CRAWLER_WINDOW_END` | `22:00` | Fin de surveillance et alerte si résultat absent |
| `CRAWLER_POLL_INTERVAL_MS` | `30000` | Cadence nominale hors attente progressive |
| `--date YYYY-MM-DD` | Optionnel | Date cible explicite pour rejeu ou rattrapage |
| `CRAWLER_HTTP_TIMEOUT_MS` | `10000` | Délai maximal par requête |
| `CRAWLER_HTTP_MAX_ATTEMPTS` | `3` | Nombre total de tentatives réseau, avec attente progressive |
| `CRAWLER_MAX_DOWNLOAD_BYTES` | `5242880` (5 Mio) | Limite sur la réponse HTML |
| `CRAWLER_USER_AGENT` | Identifiant stable de l'application, à définir | Identifier les requêtes |
| `--dry-run` | Désactivé | Découvrir et comparer sans aucune écriture BDD |
| `--csv <chemin>` | Optionnel | Rejouer un fichier local sans accès à FDJ |
| Rattrapage | Horaire et profondeur à définir | Reprendre les dates manquantes après interruption |

Valider les paramètres au démarrage. Vérifier les hôtes autorisés, y compris
après redirection. Borner la taille du HTML et le temps total de surveillance.
Ne jamais afficher les identifiants de connexion dans les logs.

Les variables frontend `VITE_*` ne doivent contenir aucun secret du crawler.
Documenter ses futures variables dans un `.env.example`, sans modifier
implicitement les priorités de chargement des environnements existants.

## Fiabilité et traçabilité attendues

- Un fichier vide, invalide ou ambigu ne modifie aucun tirage ni snapshot.
- Un rejeu identique ne crée ni doublon ni nouvelle révision métier.
- Un import partiel ne supprime pas les tirages absents du CSV.
- Une correction conserve l'identifiant officiel et publie une nouvelle révision.
- Le verrou transactionnel existant protège les imports concurrents ; la
  planification doit également limiter les exécutions concurrentes par base.
- Les reprises automatiques réseau concernent les lectures. Après une réponse
  BDD incertaine, vérifier le résultat via une nouvelle comparaison idempotente.
- Distinguer « aucun changement », « source indisponible », « format invalide »
  et « import échoué ». Une absence de nouveauté ne prouve pas la fraîcheur.
- Tracer chaque exécution, même si elle échoue avant l'import : identifiant,
  dates, environnement, phase, URL source, empreinte du contenu, date cible, nombre de tentatives,
  ajouts, corrections, dernière date connue, révision et éventuel `ImportRun.id`.
- Définir la politique d'alerte sur les échecs et sur une source durablement
  obsolète ; tenir compte du calendrier de publication et d'un délai de grâce.

L'extension de `ImportRun` ou un journal de collecte distinct reste à décider.
Toute évolution du schéma passera par une migration Prisma versionnée.

## Registre des décisions

| Sujet | Statut | Décision ou proposition |
| --- | --- | --- |
| Application dans ce repo | Acté par la demande | Automatiser la découverte et l'ajout des tirages |
| Document durable | Acté par la demande | Conserver contexte, paramètres et décisions dans `docs/` |
| Priorité de collecte | Acté le 3 décembre 2026 | Commencer par les tirages, puis les sommes annoncées à gagner |
| Finalité | Acté le 3 décembre 2026 | Maintenir le site à jour automatiquement ; la BDD seule ne suffit pas |
| Affiliation FDJ | Reporté le 3 décembre 2026 | Reprendre ultérieurement ; ne bloque pas la collecte des tirages |
| Source de données | Acté le 4 décembre 2026 | Page FDJ de résultat datée ; archives réservées au rattrapage éventuel |
| Calendrier paramétrable | Acté le 4 décembre 2026 | Mardi et vendredi soir ; plage et cadence configurables en heure de Paris |
| Runtime et emplacement | Proposé | Node.js 26, TypeScript, `apps/automation/` |
| Import | Proposé | Moteur partagé sur données validées, adaptateurs CSV et HTML distincts |
| Hébergement applicatif | Acté le 4 décembre 2026 | Frontend, API et crawler sur Vercel dans un premier temps ; BDD existante conservée |
| Exécution et calendrier | Proposé après étude du 4 décembre 2026 | Daemon intermittent Hobby, 0/1 instance pilotée par Schedules et API Vercel ; collecte interne toutes les 30 secondes |
| Corrections officielles | À décider | Appliquer automatiquement avec audit, ou demander une revue |
| Cible planifiée | Proposé | Production après validation locale et BDD de test ; Daemons Preview indisponibles pendant la bêta |
| Traçabilité de collecte | À décider | Extension de `ImportRun` ou journal distinct |
| Conservation des fichiers | À décider | Durée, emplacement et utilité de garder ZIP/CSV bruts |
| Alerte de fraîcheur | À décider | Calendrier attendu, délai de grâce et canal |

Les propositions du plan initial ne deviennent pas des décisions actées par
leur présence dans ce document. Mettre à jour ce registre avec la date et la
motivation lors des arbitrages.

## Plan des trois tâches restantes

Plan établi le 4 décembre 2026 après relecture du code. Les travaux ci-dessous
restent à implémenter. Ordre conseillé : tâche 1, développement local de la tâche
3, puis activation de la tâche 2 et validation du parcours complet.

### Tâche 1 — Raccorder le worker à la BDD

**Résultat attendu :** un résultat collecté devient un tirage officiel persistant,
avec catalogue et snapshot cohérents ; une session est terminée seulement après
confirmation de la transaction.

1. Extraire vers `packages/draw-import/` la transaction de
   `apps/api/src/draws/importDraws.ts` et les fonctions de catalogue nécessaires.
   Conserver l'API/CLI CSV existante comme adaptateur. L'API et le worker
   consomment une fonction commune prenant des tirages validés, sans convertir
   le HTML en CSV ni importer du code depuis une autre application.
2. Adapter les contrats `Draw` et les validations de
   `packages/analysis/src/contracts.ts` à la provenance HTML. Décider comment
   distinguer provenance métier et transports observés dans l'audit. À contenu
   égal, un import HTML suivi d'un CSV ne doit pas compter comme une correction
   ni provoquer une alternance artificielle des révisions. Préserver les
   révisions déjà publiées ou documenter explicitement toute évolution du contrat.
3. Conserver verrou PostgreSQL, unicité des identifiants/dates, validation de
   grille, transaction, mise à jour du catalogue et publication du snapshot.
   Un conflit d'identifiant pour une même date doit être signalé, sans fusion
   silencieuse. Les tirages absents de l'entrée ne sont jamais supprimés.
4. Ajouter un point d'intégration asynchrone au worker : attendre l'import avant
   d'émettre `imported`. Distinguer collecte réussie, import échoué et session
   terminée. Après une réponse BDD incertaine, vérifier l'état durable avant
   toute reprise ; un résultat déjà identique doit pouvoir confirmer le succès.
5. Ajouter une session durable par jeu/date, lisible par le futur contrôleur :
   état, début/fin, résultat d'import et dernière erreur. Tracer les échecs avant
   import, l'URL, l'empreinte du contenu et les tentatives. Choisir le schéma
   minimal avec `ImportRun` et une migration Prisma versionnée ; les tentatives
   échouées ne doivent pas empêcher une relance explicite.
6. Configurer `DATABASE_URL` côté worker, fournir l'exemple d'environnement et
   conserver un mode collecte/simulation sans écriture pour les diagnostics.
   Le démarrage et le build ne doivent appliquer aucune migration.

**Fichiers concernés :** `packages/draw-import/`, contrats partagés,
`packages/database/prisma/`, `apps/api/src/draws/`, fonctions de catalogue,
`apps/automation/src/`, tests associés, lockfile et documentation.

**Validation :** base de test migrée via `TEST_DATABASE_URL` ; ajout, rejeu,
correction, import HTML puis CSV identique, conflit de date, concurrence,
rollback et redémarrage après succès. La révision change pour une correction
réelle ; un rejeu identique la conserve. Politique de correction automatique à
acter avant activation ; proposition : conserver le comportement de correction
transactionnelle de l'import existant, avec audit.

### Tâche 2 — Déployer et planifier sur Vercel Hobby

**Résultat attendu :** zéro instance hors session, une instance autour des
créneaux, contrôle d'arrêt indépendant du robot.

1. Préparer l'image Docker Node.js 26 depuis le monorepo : build des dépendances
   partagées, client Prisma généré, commande worker et gestion `SIGTERM`.
   Fournir l'accès au registre privé au build sans incorporer son jeton dans
   l'image finale. Vérifier l'image localement avant tout déploiement.
2. Préparer un projet Vercel dédié à `apps/automation`, avec une seule région,
   1 Gio et zéro instance de Daemon par défaut. Vérifier les chemins de contexte
   Docker depuis le monorepo et la disponibilité des fonctionnalités bêta sur
   le compte. La BDD cible et les variables sont explicites ; aucun secret frontend.
3. Implémenter une fonction de contrôle courte appelée par Schedules toutes les
   15 minutes, en `Europe/Paris`. Elle calcule l'état désiré à l'heure réelle :
   activation dès 20 h 30 mardi/vendredi, arrêt après succès durable ou dès
   22 h 00. La collecte reste limitée à 21 h 10–22 h 00 dans le worker.
4. Sérialiser les décisions de scaling ; lire l'état avant mutation, appeler
   l'API Vercel 0/1 instance avec un jeton serveur aux droits nécessaires,
   puis vérifier la convergence. Un événement retardé ne redémarre jamais une
   session passée ou terminée. Les contrôles hors créneau rattrapent un arrêt
   manqué. Prévoir journalisation, alerte et arrêt manuel.
5. Préparer les paramètres Vercel et la procédure de livraison selon les
   conventions du repo. Les migrations restent une opération de livraison
   distincte. Préparer également la procédure de retour à zéro instance.
6. Tester d'abord l'image et le contrôleur simulés, puis un déploiement de test
   explicitement raccordé à une base de test : les Daemons bêta ne tournent
   pas en Preview. Activer ensuite la cible réelle sur autorisation explicite.

**Fichiers concernés :** Dockerfile et configuration Vercel du worker,
contrôleur et tests dans `apps/automation/`, éventuel workflow dédié,
`.env.example`, documentation de livraison.

**Validation :** transition réelle 0 → 1 → 0, consommation mémoire après arrêt,
rejeu d'événements, crash, déploiement pendant session et incident d'API Vercel.
Tester les dates été/hiver avec horloge simulée. Mesurer CPU/mémoire et vérifier
les quotas partagés. Aucun abonnement ni déploiement externe n'est déclenché
pendant la préparation du code.

### Tâche 3 — Rafraîchir le frontend depuis l'API

**Résultat attendu :** un visiteur ayant déjà le site ouvert voit le nouveau
tirage et les analyses correspondantes après rafraîchissement automatique.

1. Conserver `useDraws()` et `loadOfficialHistory()` : ils utilisent déjà l'API.
   Auditer les dernières lectures CSV et le cache HTTP de `/analysis/history` ;
   ne pas créer un second repository HTTP ou un état d'historique concurrent.
2. Ajouter un rafraîchissement React Query explicite. Proposition initiale :
   toutes les 60 secondes pour un onglet visible connecté, avec revalidation
   au retour au premier plan et après reconnexion. Ajuster ensuite si nécessaire
   la fréquence hors publication ; ne pas présenter `staleTime` comme un timer.
3. Propager un snapshot et sa révision ensemble. Vérifier que les vues
   tirages/géométrie/discovery/laboratoire et les requêtes d'évaluation
   recalculent ou invalident les données dépendantes quand la révision change.
   Conserver le traitement de `409` déjà présent dans `gridQueries.ts`.
4. Vérifier les états chargement, erreur et reprise. Une ancienne version peut
   rester visible lors d'une erreur réseau, avec une indication adaptée ; ne
   pas revenir silencieusement au CSV comme si l'historique était à jour.
5. Mettre à jour les tests de hooks et de vues, puis un E2E faisant évoluer la
   réponse API pendant que la page reste ouverte. Vérifier aussi l'erreur réseau,
   le retour en ligne et la cohérence des analyses sous la nouvelle révision.

**Fichiers concernés :** `apps/web/src/hooks/useDraws.ts`,
`apps/web/src/data/analysisApi.ts` si nécessaire, consommateurs et caches dérivés,
tests et E2E. Les anciens fichiers CSV ne sont retirés que si cela sert ce travail
et si leurs usages restants ont été vérifiés.

**Validation :** affichage automatique du nouveau tirage sans rechargement,
sans modification du CSV et sans redéploiement ; toutes les analyses utilisent
la nouvelle révision cohérente. Délai nominal proposé : un intervalle de collecte
(30 s), réseau/import, puis un intervalle frontend (60 s) pour un onglet visible.
C'est un budget de fonctionnement, pas une garantie de publication FDJ.

### Livraison et contrôles communs

- Trois changements reviewables : import persistant, rafraîchissement frontend,
  puis déploiement/contrôle Vercel ; ne pas activer un crawler avant validation
  de l'import et de la configuration de la base cible.
- Contrôles de référence : `pnpm check`, `pnpm lint`, `pnpm test:run`, `pnpm build`.
  Ajouter les intégrations BDD pertinentes et les E2E du rafraîchissement.
- À acter avant activation : politique des corrections, BDD cible, droits du
  jeton de scaling et canal d'alerte. L'éligibilité contractuelle Hobby est à
  revoir si le site devient monétisé.
- Le code, les tests et la configuration locale peuvent être préparés sans
  déploiement. Push, opérations GitHub, déploiement et activation attendent une
  autorisation explicite couvrant ces actions.

Critère de réussite : une exécution découvre un tirage publié par la source
officielle, l'ajoute une seule fois avec son historique cohérent, puis un rejeu
ne produit aucun changement métier. Une erreur de collecte reste observable et
préserve la dernière version valide de l'historique.

Critère de réussite du parcours complet : après publication à la source, un
tirage devient disponible sur le site au prochain cycle de collecte et de
rafraîchissement réussi. Le délai cible reste à fixer après mesure du délai de
publication de la source. Avec une cadence de 30 secondes, viser une détection
en un intervalle nominal, plus le temps réseau et de traitement, pendant la
fenêtre active. Le rafraîchissement frontend ajoute son propre délai. Ni un
retard de publication FDJ ni une indisponibilité réseau ne peuvent être exclus.
