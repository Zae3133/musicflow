# MusicFlow

Plateforme de transfert de playlists et de bibliothèques musicales entre services de streaming. MusicFlow lit une source via son API officielle, retrouve chaque titre sur la destination, affiche les correspondances incertaines pour validation, puis recrée la playlist avec la progression en temps réel.

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Stack](#stack)
- [Démarrage rapide](#démarrage-rapide)
- [Variables d'environnement](#variables-denvironnement)
- [Configuration des plateformes](#configuration-des-plateformes)
- [Base de données de production](#base-de-données-de-production)
- [Stripe](#stripe)
- [Scripts](#scripts)
- [Architecture](#architecture)
- [Moteur de correspondance](#moteur-de-correspondance)
- [API](#api)
- [Sécurité](#sécurité)
- [Limites assumées](#limites-assumées)
- [Tests](#tests)

## Fonctionnalités

- Inscription / connexion par email et mot de passe, sessions JWT signées.
- Connexion OAuth aux plateformes compatibles et MusicKit pour Apple Music, jetons chiffrés au repos (AES-256-GCM).
- Lecture des playlists, albums, titres likés et bibliothèques.
- Transfert en trois étapes : source, destination, contenus.
- Correspondance automatique titre / artiste / album / durée / version, avec revue manuelle des cas ambigus.
- Recherche manuelle sur la destination et remplacement d'une correspondance.
- Exécution en arrière-plan avec progression en temps réel (Server-Sent Events).
- Historique, détail, annulation et reprise.
- Plans Free et Pro avec application réelle des limites.
- Facturation Stripe (checkout, portail client, webhook).
- Export des données personnelles (RGPD) et suppression de compte.
- Interface sombre premium, responsive.

## Stack

- Next.js 15 (App Router) et React 19
- TypeScript strict
- Tailwind CSS 3.4
- Prisma 6 (SQLite en développement, PostgreSQL en production)
- jose (JWT), bcryptjs (mot de passe)
- Stripe (abonnements)
- Vitest (tests)

## Démarrage rapide

Prérequis : Node.js 20 ou plus, npm.

```bash
npm install
cp .env.example .env.local
```

Générer les secrets (PowerShell ou bash) :

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Renseigner `AUTH_SECRET` (chaîne aléatoire longue) et `TOKEN_ENCRYPTION_KEY` (la valeur base64 générée) dans `.env.local`, puis créer la base locale :

```bash
npm run db:push
npm run dev
```

Ouvrir http://localhost:3000.

Sur Windows PowerShell, si les scripts npm sont bloqués par la politique d'exécution, utiliser `npm.cmd` et `npx.cmd` (par exemple `npm.cmd install`, `npx.cmd prisma db push`).

Compte de démonstration optionnel (aucune donnée fictive n'est créée) :

```bash
# dans .env.local
DEMO_EMAIL=demo@musicflow.app
DEMO_PASSWORD=ChangeMe123!
```

```bash
npm run db:seed
```

## Variables d'environnement

| Variable | Rôle |
| --- | --- |
| `AUTH_SECRET` | Signature des sessions et de l'état OAuth (32 caractères minimum) |
| `NEXT_PUBLIC_APP_URL` | URL publique de l'application, sans slash final |
| `DATABASE_URL` | SQLite en développement, PostgreSQL en production |
| `TOKEN_ENCRYPTION_KEY` | Clé AES-256-GCM, base64 de 32 octets |
| `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` | OAuth Spotify |
| `DEEZER_CLIENT_ID` / `DEEZER_CLIENT_SECRET` | OAuth Deezer |
| `SOUNDCLOUD_CLIENT_ID` / `SOUNDCLOUD_CLIENT_SECRET` | OAuth SoundCloud |
| `TIDAL_CLIENT_ID` / `TIDAL_CLIENT_SECRET` | OAuth TIDAL (approbation requise) |
| `APPLE_MUSIC_TEAM_ID` / `APPLE_MUSIC_KEY_ID` / `APPLE_MUSIC_PRIVATE_KEY` | MusicKit : identifiants de la clé développeur ES256 (`.p8`, sauts de ligne `\n`) ; `APPLE_MUSIC_STOREFRONT` optionnel (défaut `us`) |
| `QOBUZ_APP_ID` / `QOBUZ_APP_SECRET` | Partenariat Qobuz, non actif |
| `STRIPE_SECRET_KEY` | API Stripe |
| `STRIPE_WEBHOOK_SECRET` | Signature des webhooks Stripe |
| `STRIPE_PRO_PRICE_ID` | Prix de l'abonnement Pro |

`DATABASE_URL` est aussi lu par le CLI Prisma depuis `.env`. Le fichier `.env` fourni localement ne contient que cette variable ; Next.js charge `.env.local` en priorité pour les secrets.

## Configuration des plateformes

L'URL de redirection à déclarer chez chaque fournisseur suit le modèle :

```
{NEXT_PUBLIC_APP_URL}/api/connections/{platform}/callback
```

| Plateforme | Identifiant | Redirection | Notes |
| --- | --- | --- | --- |
| Spotify | `spotify` | `/api/connections/spotify/callback` | Scopes `playlist-read-private`, `playlist-read-collaborative`, `user-library-read`, `playlist-modify-public`, `playlist-modify-private`, `user-library-modify`. Mode développement limité à 25 utilisateurs ; quota étendu à demander pour la production. |
| Deezer | `deezer` | `/api/connections/deezer/callback` | Scopes `basic_access`, `email`, `offline_access`, `manage_library`. |
| SoundCloud | `soundcloud` | `/api/connections/soundcloud/callback` | OAuth 2.1 avec PKCE, jetons rafraîchis automatiquement. Vérifier les applications autorisées dans le dashboard SoundCloud. |
| TIDAL | `tidal` | `/api/connections/tidal/callback` | OAuth 2.0 avec PKCE. L'accès à l'API nécessite une approbation de TIDAL. |
| Apple Music | `apple-music` | - | Connexion via MusicKit JS (pas de redirection OAuth). Renseigner `APPLE_MUSIC_TEAM_ID`, `APPLE_MUSIC_KEY_ID` et la clé `.p8` d'un compte Apple Developer Program ; un abonnement Apple Music est requis pour autoriser un utilisateur. |
| YouTube Music | `youtube-music` | - | Pas d'API officielle publique de transfert. Connecteur désactivé. |
| Amazon Music | `amazon-music` | - | Pas d'API publique de transfert. Connecteur désactivé. |
| Qobuz | `qobuz` | - | Accès réservé aux partenaires. Connecteur désactivé. |

Les plateformes indisponibles renvoient une erreur `PLATFORM_UNSUPPORTED` et n'affichent jamais de résultat simulé.

### Apple Music (MusicKit)

1. Créer une clé MusicKit dans Apple Developer (Team ID, Key ID, fichier `.p8`).
2. Renseigner `APPLE_MUSIC_TEAM_ID`, `APPLE_MUSIC_KEY_ID` et `APPLE_MUSIC_PRIVATE_KEY` (contenu PEM avec `\n` échappés).
3. Facultatif : `APPLE_MUSIC_STOREFRONT` (code pays, `us` par défaut).
4. Depuis l'écran Connexions, cliquer sur « Connecter » : MusicKit JS ouvre l'autorisation Apple dans le navigateur et le jeton utilisateur est stocké chiffré côté serveur.

Aucune URL de redirection n'est nécessaire. Le jeton développeur ES256 est signé côté serveur et mis en cache 12 heures.

## Base de données de production

Le développement utilise SQLite (`prisma/schema.prisma`). Pour la production, passer à PostgreSQL :

1. Remplacer le schéma par la version PostgreSQL :

```bash
cp prisma/schema.postgres.prisma prisma/schema.prisma
```

2. Définir `DATABASE_URL` :

```
DATABASE_URL="postgresql://musicflow:musicflow@localhost:5432/musicflow?schema=public"
```

3. Générer le client et appliquer le schéma :

```bash
npx prisma generate
npx prisma migrate deploy
```

Un `docker-compose.yml` est fourni pour lancer PostgreSQL localement :

```bash
docker compose up -d
```

## Stripe

1. Créer un produit et un prix récurrent dans le dashboard Stripe, renseigner `STRIPE_PRO_PRICE_ID`.
2. Renseigner `STRIPE_SECRET_KEY`.
3. Configurer le webhook vers `{NEXT_PUBLIC_APP_URL}/api/billing/webhook` et renseigner `STRIPE_WEBHOOK_SECRET`.

En local :

```bash
stripe listen --forward-to localhost:3000/api/billing/webhook
```

Événements traités : `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`.

## Scripts

| Commande | Description |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build` | Génère le client Prisma et construit l'application |
| `npm run start` | Serveur de production |
| `npm run lint` | ESLint |
| `npm run typecheck` | Vérification TypeScript |
| `npm run db:push` | Applique le schéma à la base |
| `npm run db:generate` | Génère le client Prisma |
| `npm run db:seed` | Crée le compte de démonstration si `DEMO_*` est défini |
| `npm test` | Tests Vitest |

## Architecture

```
src/
  app/
    (auth)/            login, register
    (app)/             dashboard, connections, transfer, transfers, settings, billing, help
    api/               auth, connections, library, transfers, search, billing, settings
  components/          UI réutilisable et écrans interactifs
  lib/
    connectors/        Spotify, Deezer, SoundCloud, TIDAL, Apple Music, indisponibles
    matching/          normalisation et scoring
    auth.ts            hachage et authentification
    connections.ts     connexions et rafraîchissement des jetons
    transfers.ts       préparation, correspondance, exécution, annulation
    crypto.ts          AES-256-GCM
    session.ts         JWT et cookies
    plans.ts           limites Free et Pro
    rate-limit.ts      limitation en mémoire
  middleware.ts        protection des routes
prisma/
  schema.prisma        SQLite (développement)
  schema.postgres.prisma  PostgreSQL (production)
  seed.ts              compte de démonstration optionnel
tests/
  matching.test.ts
```

Flux de transfert :

1. `POST /api/transfers` crée le transfert et ses éléments (`PENDING`).
2. La correspondance s'exécute en arrière-plan (`after`), le transfert passe en `REVIEW`.
3. L'utilisateur valide ou remplace les correspondances ambiguës.
4. `POST /api/transfers/{id}/execute` crée la playlist sur la destination et met à jour la progression (`TRANSFERRING` vers `COMPLETED`, `PARTIAL` ou `FAILED`).
5. La page de détail écoute `GET /api/transfers/{id}/stream` (SSE).

## Moteur de correspondance

Chaque candidat reçoit un score entre 0 et 1 :

- titre : 0,48
- artiste : 0,26
- album : 0,10
- durée : 0,10
- version (original, remix, radio edit, etc.) : 0,06

Règles :

- ISRC identique : score minimal de 0,98.
- Score supérieur ou égal à 0,75 : correspondance automatique.
- Score entre 0,55 et 0,75 : revue manuelle.
- Score inférieur à 0,55 : aucun candidat retenu.
- Une différence explicite / clean applique une pénalité de 0,05.

Les seuils sont définis dans `src/lib/matching/engine.ts`.

## API

| Méthode | Route | Description |
| --- | --- | --- |
| POST | `/api/auth/register` | Inscription |
| POST | `/api/auth/login` | Connexion |
| POST | `/api/auth/logout` | Déconnexion |
| GET | `/api/auth/me` | Utilisateur courant |
| GET | `/api/connections` | Connexions et plateformes |
| DELETE | `/api/connections` | Déconnexion d'une plateforme |
| GET | `/api/connections/{platform}/authorize` | Démarrage OAuth |
| GET | `/api/connections/{platform}/callback` | Retour OAuth |
| GET | `/api/library/{platform}` | Bibliothèque de la plateforme |
| POST | `/api/transfers` | Créer un transfert |
| GET | `/api/transfers` | Historique |
| GET | `/api/transfers/{id}` | Détail |
| DELETE | `/api/transfers/{id}` | Annuler |
| POST | `/api/transfers/{id}/match` | Relancer la correspondance |
| POST | `/api/transfers/{id}/execute` | Exécuter |
| PATCH | `/api/transfers/{id}/items/{itemId}` | Corriger une correspondance |
| GET | `/api/transfers/{id}/stream` | Progression SSE |
| POST | `/api/search` | Recherche sur la destination |
| PATCH | `/api/settings` | Mettre à jour le profil |
| DELETE | `/api/settings` | Supprimer le compte |
| POST | `/api/settings/password` | Changer le mot de passe |
| GET | `/api/settings/export` | Export RGPD |
| POST | `/api/billing/checkout` | Session Stripe Checkout |
| POST | `/api/billing/portal` | Portail client Stripe |
| POST | `/api/billing/webhook` | Webhook Stripe |

Les routes API protégées renvoient `401` sans session valide. Les routes de page protégées redirigent vers `/login?next=...`.

## Sécurité

- Mots de passe hachés avec bcrypt (coût 12).
- Sessions JWT HS256, cookie `httpOnly`, `SameSite=Lax`, 7 jours.
- Cookies marqués `Secure` uniquement lorsque `NEXT_PUBLIC_APP_URL` utilise HTTPS.
- Jetons OAuth et Music User Token Apple chiffrés en AES-256-GCM ; la clé n'est jamais exposée au client.
- État OAuth signé et cookie dédié ; PKCE pour SoundCloud et TIDAL.
- Limitation de débit en mémoire sur l'authentification et la recherche.
- Vérification de la signature des webhooks Stripe.
- Les jetons ne sont jamais journalisés ni renvoyés par l'API.

Important : les identifiants SoundCloud utilisés pendant le développement doivent être révoqués et régénérés avant toute mise en production.

## Limites assumées

- YouTube Music, Amazon Music restent désactivés faute d'API officielle de transfert accessible à ce projet ; Qobuz reste réservé aux partenaires. Aucune simulation n'est présentée comme un succès.
- Apple Music nécessite un compte Apple Developer Program (clé `.p8`) et l'utilisateur doit disposer d'un abonnement Apple Music actif pour autoriser MusicKit.
- Les quotas des API (Spotify en mode développement, SoundCloud, Deezer) s'appliquent aux transferts réels.
- La limitation de débit est en mémoire : pour plusieurs instances, utiliser Redis ou un service équivalent.
- Les correspondances dépendent de la qualité des métadonnées ; la revue manuelle est prévue pour cela.

## Tests

```bash
npm test
npm run typecheck
npm run lint
```

Les tests couvrent la normalisation et le scoring du moteur de correspondance (correspondances exactes, tolérances, versions, pénalités, seuils de revue).
