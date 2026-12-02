# Authentification et session utilisateur

## Contexte partagé

`AuthProvider` est monté à la racine de l’application, sous `QueryClientProvider`.
Il crée un seul `AuthClient`. La navbar, la page de connexion et les autres
fonctionnalités consomment le même état avec `useAuth()` ; `useAccount()` est
un alias vers ce contexte, et ne lance plus une requête React Query indépendante.

```tsx
import { useAuth } from '../features/auth/AuthContext.ts';

const { user, status, isAuthenticated, isRefreshing, logout, apiFetch } = useAuth();
// user : id, email, name, isAdmin, createdAt, updatedAt
// status : loading | authenticated | anonymous | unavailable
```

`loading` signifie que la session est en cours de restauration. `unavailable`
signifie que la vérification initiale a échoué sans prouver une déconnexion.
L’utilisateur déjà authentifié reste disponible pendant un refresh ou une
coupure réseau détectée avant l’envoi du refresh. `isAdmin` sert à adapter
l’interface ; les autorisations restent contrôlées par le backend à chaque appel.

Au démarrage et après F5, `GET /auth/session` relit le cookie et renvoie le profil
actuel. Un 401 déclenche une seule tentative de renouvellement. Une visite anonyme
ne produit pas de notification « session expirée » et ne vide pas les caches publics.
Une session restaurée avec une heure ou moins de validité est renouvelée immédiatement,
si sa limite absolue permet encore de prolonger l’accès.
`reloadUser()` relit le profil, notamment après une modification du compte.

## Cookies et échéances

| Donnée | Durée / emplacement |
| --- | --- |
| Access token | 12 heures ; cookie HttpOnly |
| Refresh token | 5 jours après chaque rotation ; cookie HttpOnly |
| Session absolue | 30 jours après connexion ; aucun refresh ne dépasse cette date |
| Profil et statut | Mémoire du contexte, jamais persistés dans le navigateur |

En production, les cookies portent le préfixe `__Host-`, sont Secure et utilisent
SameSite=Lax. Toutes les requêtes incluent les cookies (`credentials: 'include'`).
Aucun jeton n’est renvoyé dans le JSON ou lu par le JavaScript.

`GET /auth/session`, les réponses de connexion/inscription et le refresh exposent
uniquement les métadonnées `X-Access-Expires-At`, `X-Session-Expires-At` et
`X-Server-Time`. Le backend les expose aussi via CORS. Le front calcule les délais
à partir de l’horloge serveur ; une horloge utilisateur décalée ne change pas la
stratégie. Sans métadonnées valides, aucun délai de validité n’est inventé : le
chemin réactif sur 401 reste disponible.

## Renouvellement transparent

Tous les futurs appels authentifiés doivent utiliser `apiFetch` :

```tsx
const { apiFetch } = useAuth();
const response = await apiFetch('/users/me');
// apiFetch retourne une Response ; traiter les erreurs métier non-401 normalement.
```

1. Une réponse 401 déclenche le refresh, puis rejoue la requête une seule fois.
2. Les appels concurrents attendent la même promesse de refresh. Une génération
   permet de rejouer directement un 401 tardif si un refresh a déjà réussi.
3. Le renouvellement préventif intervient une heure avant l’échéance si la durée
   restante dépasse deux heures, à mi-parcours sinon. La minuterie est réarmée
   après la rotation. Un access token déjà plafonné par la session absolue n’est
   plus renouvelé : l’interface expire à cette échéance.
4. Après au moins cinq minutes d’onglet masqué, le retour au premier plan relit
   la session ; s’il reste une heure ou moins, le front renouvelle immédiatement.
   Un retour en ligne vérifie aussi la session. Aucun timer n’est supposé avoir
   continué de fonctionner pendant la veille de la machine.

Le refresh est un `POST /auth/refresh` sans corps. Les requêtes de connexion,
d’inscription et de logout ne passent jamais par la récupération sur 401.
Un flux HTTP non rejouable (`ReadableStream`) est refusé par `apiFetch`.

Une coupure réseau connue avant l’envoi attend le retour en ligne, sans consommer
de jeton. En revanche, un refresh envoyé n’est **jamais retenté automatiquement** :
une réponse perdue pourrait cacher une rotation déjà réalisée. Un refus, un 5xx
ou une réponse perdue termine donc la session locale. Un second 401 après replay
la termine également. `SessionExpiredError` évite un retry React Query et la navbar
invite à se reconnecter. Les requêtes ont un timeout de 15 secondes.

## Concurrence, onglets et réponses tardives

Connexion, refresh et logout passent par le même verrou Web Locks, partagé entre
les onglets de la même origine. Sous ce verrou, le refresh relit d’abord la
session : si un autre onglet a déjà renouvelé les cookies, aucune nouvelle rotation
n’est nécessaire. Cela évite de consommer deux fois un refresh token à usage unique.

BroadcastChannel signale une connexion, un refresh ou un logout aux autres
onglets, sans transmettre de profil ni de jeton. À défaut, les événements storage
jouent ce rôle. Sans Web Locks, le repli ne sérialise que les appels du même
environnement JavaScript ; la garantie entre onglets demande donc Web Locks et
une origine compatible avec cette API.

Chaque changement de session incrémente une époque. Les résultats et 401 d’une
époque précédente sont ignorés. Les requêtes protégées sont annulées lors du
logout. Un refresh ou login déjà envoyé termine son opération de cookies avant
que le logout serveur soit envoyé, puis son ancien résultat est ignoré.

## Déconnexion

La page compte enregistre le nom via `PATCH /users/me`, l’e-mail via
`PATCH /users/me/email` (`email`, `currentPassword`) et le mot de passe via
`PATCH /users/me/password` (`currentPassword`, `newPassword`). Ces appels passent
par `apiFetch`. Le nom peut être effacé avec `null`. La confirmation du nouveau
mot de passe reste une validation du formulaire ; elle n'est pas envoyée à l'API.

Le changement de mot de passe vérifie le secret actuel, puis remplace son hash
et révoque toutes les sessions dans une transaction. Le serveur efface les cookies
sur succès ; le frontend appelle ensuite `logout()` pour vider le contexte, les
caches et notifier les autres onglets, puis invite à se reconnecter. Un mot de
passe actuel incorrect renvoie 403 : cette erreur métier ne déclenche ni refresh
ni déconnexion. Les tentatives sont limitées à cinq par minute et par IP.

Le changement d’e-mail vérifie aussi le mot de passe actuel et révoque toutes les
sessions dans la même transaction que la modification de l’adresse. Le formulaire
invite ensuite à se reconnecter avec la nouvelle adresse. Un doublon renvoie 409
sans modifier le profil ni ses sessions. L’adresse est normalisée en minuscules.
Aucun lien de confirmation n’est envoyé : cette opération, comme l’inscription
actuelle, ne prouve pas la propriété de l’adresse et ne permet pas de lier une
identité externe. Les tentatives sont limitées à cinq par minute et par IP.

`logout()` est le seul point d’entrée de déconnexion manuelle :

- Efface immédiatement l’utilisateur et les échéances, arrête le renouvellement,
  annule les appels protégés et vide le cache React Query.
- Notifie les autres onglets.
- Appelle `POST /auth/logout`, qui révoque la session et efface les deux cookies,
  même avec un access token expiré. Cet appel ne déclenche jamais de refresh.

Si le serveur est injoignable, le contexte reste déconnecté et affiche que la
déconnexion serveur n’a pas pu être confirmée. Un marqueur non secret
`izeetok:logout-pending` empêche de restaurer l’ancien cookie après F5 et permet
de retenter ce logout idempotent au retour réseau ou via « Réessayer ». Une
connexion explicite réussie enlève aussi ce marqueur. La persistance du marqueur
suppose que le stockage navigateur soit disponible ; le JavaScript ne peut pas
effacer seul un cookie HttpOnly.

Les préférences locales et la grille d’analyse déjà saisie restent disponibles.
La fin automatique d’une session efface le même état local et le cache, puis
affiche « Votre session a expiré ». Elle ne relance jamais un refresh échoué et
ne prétend pas avoir révoqué le cookie sur le serveur.

## Références retenues

La séparation état utilisateur / client partagé s’inspire du `UserContext` et de
`useProvideSession` du projet control-app. La récupération sur 401, la promesse
partagée, la génération, l’époque et les contrôles de veille s’inspirent de
`paxtracer-mobile/docs/AUTH_STRATEGY.md`. L’adaptation web conserve la restauration
par cookie après F5 et ajoute la coordination entre onglets.
