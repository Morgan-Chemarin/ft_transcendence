# Audit de sécurité et de qualité — ft_transcendence

**Date :** 20 juillet 2026
**Périmètre :** analyse statique du backend (NestJS, 5044 lignes), du frontend (React/Vite/Babylon), de la configuration nginx, Docker et du schéma Prisma, croisée avec les exigences de `en.subject.pdf`.
**Méthode :** revue de code uniquement. L'application n'a **pas** été exécutée (aucun test dynamique), le moteur Rust `chess-bot` n'a pas été audité en profondeur, et les 30 fichiers de `docs/` n'ont pas été relus.

---

## Sommaire

| Gravité | Nombre | Détail |
|---|---|---|
| 🔴 Critique | 1 | Autorisation absente sur les coups de jeu |
| 🟠 Élevé | 2 | XSS stocké (avatar), prise de contrôle de compte (email) |
| 🟡 Moyen | 7 | Rate limiting, énumération, crashs 500, en-têtes |
| ⚪ Faible | 8 | Qualité, code mort, conformité sujet |

---

## 🔴 CRITIQUE

### 1. N'importe qui peut jouer les coups de n'importe quelle partie

**Fichiers :** `backend/src/websockets/game/game.service.ts:20`, `backend/src/websockets/game/game.gateway.ts:28-39`

```js
const response = await this.gameService.playMove(gameIdNum, data.uci);  // pas d'userId !
```

`playMove(gameId, uciMove)` **ne reçoit jamais l'identité de l'appelant**. Il vérifie que la partie existe, qu'elle est `ONGOING` et que le coup est légal aux échecs — mais **jamais** que l'appelant est `game.whiteId` / `game.blackId`, ni que c'est son tour.

Le contraste est net avec les autres handlers, qui font tous le contrôle :

```js
// resignGame:164, acceptDraw:192, claimTimeout:122
if (resigningUserId !== game.whiteId && resigningUserId !== game.blackId)
  throw new BadRequestException('You are not a player in this game');
```

**Exploitation.** Tout compte authentifié émet :

```js
socket.emit('move.play', { gameId: 42, uci: 'e2e4' })
```

Les IDs de partie sont auto-incrémentés, donc triviaux à énumérer. L'attaquant joue **pour les deux camps** dans la partie d'autrui. De plus `game.gateway.ts:55` attribue `winnerId: client.data.user.id` — l'attaquant est annoncé vainqueur d'une partie où il n'a jamais joué.

**Correctif (~5 lignes).** Passer `client.data.user.id` à `playMove`, y ajouter le même garde que `resignGame`, et vérifier que la couleur au trait (`game.activeColor`) correspond bien au joueur appelant.

---

## 🟠 ÉLEVÉ

### 2. XSS stocké via l'upload d'avatar

**Fichier :** `backend/src/users/avatar/avatar.service.ts:36-46`

```js
const fileExtension = file.originalname.split('.').pop();   // contrôlé par l'attaquant, jamais validé
const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
if (!allowedMimes.includes(file.mimetype)) { ... }          // mimetype = en-tête fourni par le client
const fileName = `avatar_${userId}_${randomUUID()}.${fileExtension}`;
```

Deux défauts se combinent :

1. `file.mimetype` provient de l'en-tête `Content-Type` de la partie multipart — **entièrement falsifiable** par le client.
2. L'extension est extraite de `originalname` et **n'est comparée à aucune liste blanche**.

On uploade donc `payload.html` en annonçant `Content-Type: image/png` : le contrôle MIME passe, le fichier est stocké en `.html`.

Il est ensuite servi par `avatar.controller.ts:27-33` — endpoint `@Public()` — via `res.sendFile`, qui déduit le `Content-Type` de l'extension. **Le HTML/JS s'exécute alors sur l'origine de l'application.** Même chose avec `.svg`. Aucun `X-Content-Type-Options: nosniff` ne vient amortir.

**Atténuation réelle :** le token d'accès est gardé en mémoire (pas en `localStorage`), donc pas de vol de token direct. Le cookie `refreshToken` reste toutefois exploitable pour des actions authentifiées depuis l'origine.

**Correctif.** Liste blanche stricte d'extensions déduite du type réel (vérification des magic bytes), et jamais de l'`originalname`. Ajouter `nosniff`.

### 3. Changement d'email sans revérification → prise de contrôle via Google

**Fichiers :** `backend/src/users/users.service.ts:117-127`, `backend/src/users/dto/update-user.dto.ts`, `backend/src/auth/auth.service.ts:361-371`

`UpdateUserDto` autorise le champ `email`, et `updateProfile` fait `data: dto` — le nouvel email est écrit **sans revérification, et `emailVerified` reste à `true`**.

Chaîné avec le rattachement par email de l'OAuth Google :

```js
const byEmail = await this.prisma.user.findUnique({ where: { email: googleUser.email } });
if (byEmail) return this.prisma.user.update({
  where: { id: byEmail.id },
  data: { googleId: googleUser.googleId, emailVerified: true },
});
```

**Scénario d'attaque :**

1. L'attaquant modifie l'email de son compte en `victime@gmail.com` (aucune vérification demandée).
2. La victime se connecte via Google avec cette adresse.
3. Le lookup par email tombe sur le compte de l'attaquant.
4. **La victime obtient une session sur le compte de l'attaquant**, dont ce dernier connaît le mot de passe.

**Correctif.** Exiger une revérification par email avant tout changement d'adresse (repasser `emailVerified` à `false` et envoyer un token), et ne lier un compte Google par email que si celui-ci est vérifié.

---

## 🟡 MOYEN

| # | Problème | Emplacement |
|---|---|---|
| 4 | **Aucun rate limiting** (pas de `@nestjs/throttler`) → brute-force sur le login, spam d'emails de reset et d'inscriptions | global |
| 5 | **Énumération d'utilisateurs** : `404` si l'email n'existe pas, `401` si le mot de passe est faux. Le message est identique mais le **code HTTP** diffère. `bcrypt.compare` n'étant pas exécuté dans le premier cas, l'écart de timing confirme la réponse | `auth.service.ts:147-161` |
| 6 | **TypeError à chaque connexion WS rejetée** : `const userId = client.data.user.id;` est déréférencé **avant** le garde `if (!userId)`. Token absent ou invalide → `client.data.user` vaut `undefined` → exception à chaque `handleDisconnect` | `connection.gateway.ts:127` |
| 7 | `verifyEmail(@Body() body: { token: string })` utilise un type inline, donc **pas de DTO** : `ValidationPipe` ne valide rien. Un `POST {}` provoque `crypto.update(undefined)` → 500 | `auth.controller.ts:47` |
| 8 | `game.end` supprime une partie bot par id **sans contrôle de propriétaire**. Les vraies parties sont protégées par le test `whiteId !== blackId`, mais pas les parties bot d'autrui | `bot.gateway.ts:46`, `bot.service.ts:38` |
| 9 | `limit` / `offset` passés à `parseInt` **sans validation** : `?limit=abc` → `NaN` → erreur Prisma 500. Aucune borne maximale non plus | `chat.controller.ts:32-40` |
| 10 | **Aucun en-tête de sécurité** : pas de helmet côté Nest, ni HSTS / `nosniff` / CSP / `X-Frame-Options` côté nginx (le `nosniff` limiterait le point 2) | `main.ts`, `nginx/nginx.conf` |

---

## ⚪ FAIBLE / qualité

- **`console.log('user:', req.user)` en production** — fuite de données personnelles dans les logs serveur (`auth.controller.ts:34`).
- **13 `console.*` dans le frontend**, dont des logs de debug avec emojis (`ProfilePage.tsx:52,56`, `useFriend.ts:74`). Le sujet exige une console **sans warning ni erreur** ; un correcteur ouvrira les devtools.
- **Pas de validation de longueur du mot de passe côté frontend** (`RegisterPage.tsx`) alors que le backend exige 12 caractères. Le sujet impose une validation **des deux côtés**.
- **Privacy Policy inexacte** : elle affirme stocker le token d'accès en `localStorage`, or **aucun `localStorage` n'est utilisé** dans le code (le token vit en mémoire). Bonne pratique, mauvaise documentation — et le sujet exige un contenu pertinent et exact.
- **Code mort** : `backend/src/validation-moove/constants.ts` (`INITIAL_FEN` jamais importé, la FEN étant réécrite en dur dans `bot.service.ts:23`) et `frontend/src/demo.test.ts` (test placeholder de CI).
- **Bloc nginx inutile** : le `listen 80` avec redirection HTTPS n'est jamais atteint, seul `8443:443` est mappé dans `docker-compose.yml`.
- **`MAIL_TRANSPORT`** déclaré dans `.env.example` mais inutilisé dans le code.
- **`ValidationPipe` sans `transform: true`** (`main.ts:21`).

---

## ✅ Ce qui est solide

Le fond du projet est au-dessus de la moyenne pour un ft_transcendence :

- **Aucune injection SQL** — Prisma utilisé partout, zéro `$queryRaw` / `$executeRaw`.
- **Aucun `dangerouslySetInnerHTML`, `eval` ou `innerHTML`** — React échappe par défaut, le chat n'est pas vulnérable au XSS.
- **Cryptographie d'authentification exemplaire** : bcrypt à 12 tours, refresh tokens hashés en SHA-256 en base, **rotation avec détection de réutilisation** (`auth.service.ts:284-290`), tokens de vérification hashés, message générique anti-énumération sur le reset de mot de passe.
- **Cookies bien configurés** : `httpOnly` + `sameSite: strict` + `secure`, et `NODE_ENV=production` est effectivement positionné dans le Dockerfile backend.
- **Identité WebSocket fiable** : tous les gateways lisent `client.data.user`, posé après vérification du JWT dans `handleConnection` — jamais un `userId` fourni par le client.
- **Pas d'IDOR** dans les contrôleurs REST : l'acteur vient toujours du JWT. `replay.service.ts:30` vérifie la participation, les conversations sont cloisonnées aux deux interlocuteurs, le blocage chat est bidirectionnel.
- **Docker propre** : postgres et backend non exposés sur l'hôte, secrets via `env_file`, healthcheck, volumes nommés. Le `.env` n'a **jamais** été commité (vérifié sur tout l'historique git).
- **Schéma Prisma soigné** : cascades, contraintes uniques, index.
- **README conforme au sujet** : ligne d'introduction en italique, et toutes les sections obligatoires présentes (Description, Instructions, Resources dont « Use of AI », Team Information, Project Management, Technical Stack, Database Schema, Modules avec points, Features List, Individual Contributions).

---

## Ordre de correction conseillé

**Avant la soutenance :**

1. **Point 1** — autorisation sur `playMove` (le plus grave, et le plus rapide à corriger)
2. **Point 2** — liste blanche d'extensions sur l'upload d'avatar
3. **Point 3** — revérification email
4. **Points 6 et 7** — erreurs 500 faciles à déclencher devant un correcteur
5. **Console frontend** — exigence explicite du sujet (« No warnings or errors should appear in the browser console »)

Les points 4, 5, 8, 9 et 10 sont à traiter ensuite ; les points « faible » relèvent du polissage.
