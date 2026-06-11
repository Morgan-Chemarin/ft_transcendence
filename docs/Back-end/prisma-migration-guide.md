# Guide : Prisma Migrate dans ft_transcendence

Ce guide te permet d'intégrer Prisma (ORM + migrations) dans le projet, étape par étape. Tu feras chaque modification toi-même ; le but est de comprendre ce que tu touches.

---

## Théorie : comment fonctionne Prisma

Prisma est composé de **trois éléments distincts** :

| Élément | Rôle |
|---|---|
| **Prisma Schema** (`schema.prisma`) | Fichier de configuration central. Décrit la base de données (connexion) et les modèles (tables). |
| **Prisma Client** (`@prisma/client`) | Client TypeScript auto-généré depuis le schema. C'est ce que NestJS importe pour faire des requêtes. |
| **Prisma Migrate** | Système de migration. Lit le schema, génère des fichiers SQL, les applique à la base. |

### Les deux commandes de migration

**`prisma migrate dev`** — pour le développement seulement.
- Interactif : demande un nom de migration
- Lit `schema.prisma`, calcule le diff avec la dernière migration, génère un fichier SQL dans `prisma/migrations/<timestamp>_<nom>/migration.sql`
- Applique ce SQL à ta base de dev
- Régénère le client TypeScript

**`prisma migrate deploy`** — pour la prod et Docker.
- Non-interactif (pas de prompt)
- Lit les fichiers SQL qui existent dans `prisma/migrations/` et applique ceux qui n'ont pas encore été appliqués
- **Idempotent** : si tout est déjà appliqué, il ne fait rien
- C'est pour ça qu'on peut le lancer à chaque démarrage de container sans risque

### Pourquoi commiter les fichiers `prisma/migrations/` ?

Ces fichiers SQL **sont l'historique de ta base de données**. Quand un collègue clone le repo et fait `make dev`, le container backend lance `prisma migrate deploy`, lit ces fichiers, et recrée la même structure de base. Sans ces fichiers commiters, chacun aurait une base différente.

```
schema.prisma  ←  ta source de vérité (ce que tu modifies)
      │
      │  make migrate (dev interactif)
      ▼
prisma/migrations/
  20260611_init/migration.sql   ← généré + commité dans git
  20260615_add_rating/migration.sql
      │
      │  prisma migrate deploy (automatique au démarrage Docker)
      ▼
PostgreSQL  (tables créées/mises à jour)
```

---

## Étape 1 — Déclarer Prisma dans `package.json`

### Pourquoi c'est nécessaire

Prisma est actuellement installé dans `node_modules` comme **dépendance transitive** (il a été tiré par autre chose). Si cette autre dépendance change de version ou disparaît, tu perds Prisma silencieusement. Il faut le déclarer **explicitement** pour que Docker construise l'image correctement et que l'intention soit documentée.

### Ce qu'il faut faire

Ouvre `backend/package.json`. Ajoute :

Dans `"dependencies"` (runtime — survit à `npm prune --omit=dev`) :
```json
"@prisma/client": "^7.8.0"
```

Dans `"devDependencies"` (CLI — utilisé seulement au build, pas à runtime) :
```json
"prisma": "^7.8.0"
```

> **Pourquoi cette séparation ?**
> - `prisma` est la CLI (la commande). NestJS ne l'appelle jamais directement en production.
> - `@prisma/client` est le module que ton code TypeScript importe (`new PrismaClient()`). Il doit être présent en prod.

### Commande à lancer ensuite

```bash
cd backend && npm install
```

Cela régénère `package-lock.json` pour que les versions soient verrouillées. **Commite `package.json` et `package-lock.json` ensemble.**

---

## Étape 2 — Créer `backend/prisma/schema.prisma`

Crée le répertoire `backend/prisma/` et le fichier `schema.prisma` avec ce contenu :

```prisma
// La connexion à la base de données.
// `env("DATABASE_URL")` lit la variable d'environnement DATABASE_URL.
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// Ce bloc dit à Prisma de générer un client TypeScript.
// Le résultat va dans node_modules/@prisma/client.
generator client {
  provider = "prisma-client-js"
}

// model = une table PostgreSQL.
// Prisma crée la table "users" (pluriel snake_case automatique).
// @id           → clé primaire
// @default(autoincrement()) → SERIAL en PostgreSQL
// @unique       → contrainte UNIQUE sur la colonne
// String?       → le ? rend le champ nullable (NULL autorisé)
// @default(now()) → DEFAULT NOW()
model User {
  id           Int      @id @default(autoincrement())
  username     String   @unique
  email        String   @unique
  passwordHash String
  avatar       String?
  createdAt    DateTime @default(now())

  // Relations : un User peut avoir joué de nombreuses parties
  gamesAsWhite Game[]   @relation("WhitePlayer")
  gamesAsBlack Game[]   @relation("BlackPlayer")
  moves        Move[]
}

// GameStatus est un enum → Prisma crée un type ENUM natif PostgreSQL
enum GameStatus {
  WAITING
  IN_PROGRESS
  FINISHED
  ABANDONED
}

model Game {
  id            Int        @id @default(autoincrement())
  playerWhiteId Int
  playerBlackId Int
  status        GameStatus @default(WAITING)
  currentFen    String?    // null tant que la partie n'a pas commencé
  winner        String?    // null tant que la partie n'est pas terminée
  startedAt     DateTime   @default(now())
  endedAt       DateTime?  // null tant que la partie est en cours

  // Les deux FK vers User nécessitent des noms de relation explicites
  // car Prisma ne peut pas deviner laquelle est "white" et laquelle est "black".
  playerWhite User   @relation("WhitePlayer", fields: [playerWhiteId], references: [id])
  playerBlack User   @relation("BlackPlayer", fields: [playerBlackId], references: [id])
  moves       Move[]
}

model Move {
  id         Int      @id @default(autoincrement())
  gameId     Int
  playerId   Int
  from       String
  to         String
  fen        String
  moveNumber Int
  playedAt   DateTime @default(now())

  game   Game @relation(fields: [gameId], references: [id])
  player User @relation(fields: [playerId], references: [id])
}
```

### Vérifier que le schema est valide

```bash
cd backend && npx prisma validate
# Attendu : "The schema at prisma/schema.prisma is valid ✔"
```

---

## Étape 3 — Corriger `.env`

Ouvre `.env` à la racine du projet. Change cette ligne :

```env
# Avant
POSTGRES_DB_NAME=transcendence_db

# Après
POSTGRES_DB=transcendence
```

**Pourquoi ?** L'image Docker officielle `postgres` reconnaît la variable `POSTGRES_DB` pour créer la base au premier démarrage. `POSTGRES_DB_NAME` n'est pas un nom standard reconnu — la base ne serait jamais créée. La valeur `transcendence` doit correspondre à ce qui est dans la `DATABASE_URL` : `postgresql://user:password@db:5432/transcendence`.

---

## Étape 4 — Ajouter PostgreSQL dans les docker-compose

### Concept : healthcheck + `depends_on`

`depends_on: backend: db` par défaut attend seulement que le **container** démarre, pas que PostgreSQL soit **prêt à accepter des connexions** (il lui faut ~2 secondes d'init). Si le backend démarre trop tôt, `prisma migrate deploy` va échouer car la base n'est pas encore disponible.

La solution : définir un **healthcheck** sur le container db, puis utiliser `condition: service_healthy` dans `depends_on`. Docker attend que le healthcheck passe avant de démarrer le backend.

### `docker-compose.yml` (prod)

Ajoute le service `db` et modifie `backend` :

```yaml
services:
  db:
    container_name: db
    image: postgres:17-alpine
    restart: unless-stopped
    env_file: .env                          # lit POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U user -d transcendence"]
      interval: 5s
      timeout: 5s
      retries: 5
      start_period: 10s                     # donne 10s à PostgreSQL pour s'initialiser

  backend:
    container_name: backend
    build:
      context: ./backend
      target: prod
    env_file: .env                          # DATABASE_URL accessible dans le container
    ports:
      - "3000:3000"
    depends_on:
      db:
        condition: service_healthy          # attend le healthcheck, pas juste le démarrage

  frontend:
    container_name: frontend
    image: ft_transcendence-frontend-prod
    build:
      context: .
      dockerfile: frontend/Dockerfile.prod
    ports:
      - "5173:5173"
    depends_on:
      - backend

volumes:
  postgres_data:
```

### `docker-compose.dev.yml` (dev)

Même structure, mais avec des noms et volumes **séparés** (pour que les données dev/prod ne se mélangent pas) :

```yaml
services:
  db:
    container_name: db-dev
    image: postgres:17-alpine
    restart: unless-stopped
    env_file: .env
    volumes:
      - postgres_data_dev:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U user -d transcendence"]
      interval: 5s
      timeout: 5s
      retries: 5
      start_period: 10s

  backend:
    container_name: backend-dev
    build:
      context: ./backend
      target: dev
    env_file: .env
    ports:
      - "3000:3000"
    volumes:
      - ./backend/src:/app/src
    depends_on:
      db:
        condition: service_healthy

  frontend:
    container_name: frontend-dev
    image: ft_transcendence-frontend-dev
    build:
      context: .
      dockerfile: frontend/Dockerfile.dev
    ports:
      - "5173:5173"
    volumes:
      - ./frontend/src:/app/src
      - frontend_wasm:/app/src/wasm
    depends_on:
      - backend

volumes:
  frontend_wasm:
  postgres_data_dev:
```

---

## Étape 5 — Mettre à jour `backend/Dockerfile`

Deux choses à ajouter :

1. **`npx prisma generate`** pendant le build — génère les types TypeScript depuis `schema.prisma`. Pas besoin de la base, juste du schema.
2. **`npx prisma migrate deploy`** au démarrage du container — applique les migrations en attente. Besoin de la base (gérée par `depends_on: service_healthy`).

```dockerfile
FROM node:26-alpine AS dev
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# Génère le client TypeScript depuis schema.prisma (sans base de données)
RUN npx prisma generate
EXPOSE 3000
# Au démarrage : applique les migrations, puis lance NestJS en mode watch
CMD ["sh", "-c", "npx prisma migrate deploy && npm run start:dev"]

FROM node:26-alpine AS prod
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build
# IMPORTANT : générer le client AVANT npm prune
# prisma (CLI) est une devDependency — elle sera supprimée par prune
# @prisma/client (les types générés) est une dependency — elle survit
RUN npx prisma generate
RUN npm prune --omit=dev
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && npm run start:prod"]
```

> **Pourquoi `sh -c "cmd1 && cmd2"` ?** La directive `CMD` en mode tableau `["cmd"]` n'invoque pas de shell. Pour enchaîner deux commandes avec `&&`, il faut appeler `sh` explicitement.

---

## Étape 6 — Ajouter les targets Makefile

Ajoute ces targets dans `Makefile`, dans la section App (après les règles existantes) :

```makefile
# ── Database / Prisma ─────────────────────────────────────────────────────────
#
# make migrate  : crée une nouvelle migration à partir des changements dans schema.prisma.
#                 Interactif — Prisma demandera un nom (ex: "add_users").
#                 Prérequis : make dev doit tourner.
#
# make db-shell : ouvre un shell psql dans le container de dev pour inspecter la base.
#
# make db-reset : remet la base de dev à zéro et réapplique toutes les migrations.
#                 ATTENTION : supprime toutes les données de dev.

migrate:
	docker compose -f docker-compose.dev.yml exec backend npx prisma migrate dev

db-shell:
	docker compose -f docker-compose.dev.yml exec db psql -U user -d transcendence

db-reset:
	docker compose -f docker-compose.dev.yml exec backend npx prisma migrate reset --force
```

Et ajoute `migrate db-shell db-reset` à la ligne `.PHONY` existante.

---

## Workflow complet

### Bootstrap — première fois sur une machine vierge

```bash
# 1. Lancer l'environnement de dev (db + backend + frontend)
make dev

# 2. Attendre que les containers soient healthy
docker compose -f docker-compose.dev.yml ps
# db-dev doit être "healthy", backend-dev "running"

# 3. Créer la première migration (une seule fois par base de données vierge)
make migrate
# Prisma demande : "Enter a name for the new migration:" → tape "init"
# Résultat : backend/prisma/migrations/20260611XXXXXX_init/migration.sql créé et appliqué

# 4. Commiter les fichiers générés
git add backend/prisma/ backend/package.json backend/package-lock.json
git commit -m "feat: prisma schema and initial migration"
```

### Démarrage normal (`make dev` ou `make`)

```bash
make dev   # (ou make pour la prod)
```

Le backend lance automatiquement `prisma migrate deploy` avant NestJS. S'il n'y a pas de migrations en attente, il affiche "No pending migrations to apply." et démarre directement.

### Modifier le schéma plus tard

```bash
# 1. Éditer backend/prisma/schema.prisma (ex: ajouter un champ `rating` sur User)

# 2. Créer la migration
make migrate
# → nom : "add_user_rating"
# → Prisma génère migration.sql avec ALTER TABLE

# 3. Commiter
git add backend/prisma/migrations/
git commit -m "feat: add user rating"

# Tes collègues : au prochain `make dev`, la migration s'applique automatiquement
```

---

## Vérification étape par étape

```bash
# 1. Schema valide ?
cd backend && npx prisma validate

# 2. Containers démarrent sans erreur ?
make dev
docker compose -f docker-compose.dev.yml ps
# Attendu : db-dev (healthy), backend-dev (running), frontend-dev (running)

# 3. Créer la migration init
make migrate   # → nom : "init"

# 4. Inspecter la base
make db-shell
# Dans psql :
\dt             # → tables users, games, moves
\dT             # → enum type "GameStatus"
\q              # quitter

# 5. Logs du backend (migration réussie ?)
docker compose -f docker-compose.dev.yml logs backend
# Ligne attendue : "All migrations have been successfully applied."
# ou : "No pending migrations to apply."
# Puis les logs NestJS normaux

# 6. Test prod
make re         # rebuild prod
docker compose logs backend
# Même vérification
```

---

## Résumé des fichiers à modifier

| Fichier | Modification |
|---|---|
| `backend/package.json` | + `@prisma/client` dans deps, + `prisma` dans devDeps |
| `backend/package-lock.json` | Régénéré par `npm install` |
| `backend/prisma/schema.prisma` | **Nouveau** — modèles User, Game, Move |
| `backend/Dockerfile` | + `prisma generate` au build, + `prisma migrate deploy` au CMD |
| `docker-compose.yml` | + service `db`, + `env_file` backend, + `depends_on: service_healthy` |
| `docker-compose.dev.yml` | Idem |
| `.env` | `POSTGRES_DB_NAME` → `POSTGRES_DB=transcendence` |
| `Makefile` | + `migrate`, `db-shell`, `db-reset` |
| `backend/prisma/migrations/` | **Généré** par `make migrate` — à commiter |
