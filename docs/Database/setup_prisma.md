# Setup Prisma & PostgreSQL — Guide personnel

> Note personnelle, étape par étape. Branche : `dev-back`.  
> Objectif : avoir `User`, `RefreshToken` et `Game` en base, `PrismaService` injecté dans NestJS, pour que jmagand puisse commencer l'auth.

---

## État actuel de la branche (ce qui est déjà là)

```
docker-compose.yml          ✓ backend + frontend, MAIS pas de service "db"
.env                        ✓ DATABASE_URL pointe sur db:5432, POSTGRES_USER/PASSWORD/DB_NAME
.env.example                ✗ manquant (exigé par le sujet)
backend/
  package.json              ✓ prisma@7.8.0 + @prisma/client@7.8.0 + @prisma/adapter-pg installés
  Dockerfile                ✓ contient déjà "RUN npx prisma generate"
  prisma/
    schema.prisma           ✓ existe MAIS incomplet (datasource sans url, model User basique)
  src/
    app.module.ts           ✓ mais PrismaModule pas encore importé
    prisma/                 ✗ manquant (PrismaService + PrismaModule à créer)
```

Ce qu'il reste à faire :
1. Ajouter le service `db` dans `docker-compose.yml`
2. Corriger et compléter `schema.prisma`
3. Ajouter `backend/generated/` dans `.gitignore`
4. Créer `PrismaService` et `PrismaModule`
5. Importer `PrismaModule` dans `AppModule`
6. Lancer la première migration
7. Créer `.env.example`

---

## Étape 1 — Ajouter PostgreSQL dans `docker-compose.yml`

Le `.env` contient `DATABASE_URL="postgresql://user:password@db:5432/…"`. Le nom `db` dans l'URL correspond au nom du service Docker que l'on va ajouter. Sans ce service, NestJS ne peut pas se connecter.

Remplacer le contenu de `docker-compose.yml` par :

```yaml
services:
  db:
    image: postgres:16
    restart: unless-stopped
    env_file:
      - .env
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB_NAME}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB_NAME}"]
      interval: 5s
      timeout: 5s
      retries: 5

  backend:
    container_name: backend
    build:
      context: ./backend
    ports:
      - "3000:3000"
    depends_on:
      db:
        condition: service_healthy   # attend que Postgres soit prêt, pas juste démarré
    env_file:
      - .env
    environment:
      - DATABASE_URL=${DATABASE_URL}

  frontend:
    container_name: frontend
    build:
      context: .
      dockerfile: frontend/Dockerfile
    ports:
      - "5173:5173"
    depends_on:
      - backend

volumes:
  postgres_data:
```

**Explications :**

`image: postgres:16` — Docker télécharge l'image officielle PostgreSQL v16 depuis Docker Hub. Pas besoin d'installer Postgres sur la machine hôte.

`env_file: .env` + `environment: POSTGRES_USER: ${POSTGRES_USER}` — deux mécanismes distincts :
- `env_file` lit le fichier `.env` et injecte *toutes* ses variables dans le container
- `environment: POSTGRES_USER: ${POSTGRES_USER}` : Docker lit `${POSTGRES_USER}` depuis le `.env` *du host* pour résoudre la valeur dans le yaml, puis la passe au container sous ce nom précis
On fait les deux parce que PostgreSQL exige que ses variables de config s'appellent exactement `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` pour initialiser la base au premier démarrage.

`volumes: - postgres_data:/var/lib/postgresql/data` — PostgreSQL stocke ses données dans ce dossier à l'intérieur du container. Sans volume, tout est perdu au `docker compose down`. Avec un volume *nommé* (`postgres_data`), Docker le préserve entre les redémarrages.

`healthcheck` + `condition: service_healthy` — `depends_on` sans healthcheck garantit seulement que le *container* `db` a démarré, pas que PostgreSQL *accepte des connexions*. PostgreSQL prend quelques secondes à s'initialiser. Avec `service_healthy`, Docker attend que `pg_isready` réponde avant de lancer le backend. Sans ça, NestJS crashe au démarrage si Postgres n'est pas encore prêt.

---

## Étape 2 — Corriger `backend/prisma/schema.prisma`

Le fichier existe mais a deux problèmes :
- `datasource db` n'a pas de `url` → Prisma ne sait pas où se connecter pour les migrations
- Le `model User` est un placeholder minimaliste

Remplacer tout le contenu par le schema suivant. Chaque décorateur est expliqué.

```prisma
generator client {
  provider = "prisma-client"
  output   = "../generated/prisma"
}
```

`generator client` — déclare que Prisma doit générer un client TypeScript.

`provider = "prisma-client"` — syntaxe Prisma 7+ avec driver adapters (voir Étape 4 pour ce que ça change dans NestJS). L'ancienne syntaxe était `"prisma-client-js"`.

`output = "../generated/prisma"` — chemin de sortie *relatif à `schema.prisma`*. Comme `schema.prisma` est dans `backend/prisma/`, ce chemin pointe sur `backend/generated/prisma/`. Le client TypeScript généré se retrouve là. Depuis `backend/src/`, l'import est `from '../../generated/prisma'`.

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

`datasource db` — déclare la connexion à la base.

`provider = "postgresql"` — le type de base (Prisma supporte aussi mysql, sqlite, mongodb…).

`url = env("DATABASE_URL")` — Prisma lit la variable d'environnement `DATABASE_URL` au runtime. Ne jamais coller l'URL en dur ici, elle serait commitée en clair dans git.

> Cette ligne était absente dans le fichier actuel. Elle est indispensable pour que `prisma migrate dev` sache où appliquer les migrations.

---

### Les modèles actifs : User, RefreshToken, Game

```prisma
// ─── ACTIF ────────────────────────────────────────────────────────────────────

model User {
  // @id           → clé primaire : identifiant unique de la ligne, jamais réutilisé
  // @default(autoincrement()) → PostgreSQL génère 1, 2, 3… automatiquement à chaque INSERT
  //                             En SQL : colonne de type SERIAL (entier auto-incrémenté)
  id               Int       @id @default(autoincrement())

  // @unique       → contrainte d'unicité côté base : deux users ne peuvent pas avoir le même username
  //                 PostgreSQL rejette l'INSERT avec une erreur si doublon
  //                 Prisma lèvera une PrismaClientKnownRequestError (code P2002)
  username         String    @unique

  // String?       → le "?" rend le champ nullable. En SQL : la colonne peut contenir NULL
  //                 Utile pour l'anonymisation RGPD : on peut effacer l'email sans supprimer la ligne
  email            String?   @unique

  passwordHash     String?   // nullable : compte OAuth futur sans mot de passe local
  avatarUrl        String?

  // @default(false) → valeur par défaut si non fournie à l'INSERT
  isOnline         Boolean   @default(false)
  anonymized       Boolean   @default(false)

  gdprConsentAt    DateTime? // DateTime? → timestamp nullable (null = utilisateur pas encore passé par la Privacy Policy)
  twoFactorSecret  String?   // clé TOTP pour les applis d'authentification (null = 2FA désactivé)
  twoFactorEnabled Boolean   @default(false)

  // @default(now()) → PostgreSQL insère automatiquement la date/heure courante à l'INSERT
  createdAt        DateTime  @default(now())

  // Ces lignes ne créent PAS de colonnes en base
  // Elles déclarent des relations virtuelles : Prisma les utilise pour générer
  // des méthodes include/select mais elles n'existent pas dans le SQL
  gamesAsWhite  Game[]       @relation("WhitePlayer")
  gamesAsBlack  Game[]       @relation("BlackPlayer")
  refreshTokens RefreshToken[]
}

model RefreshToken {
  id        Int      @id @default(autoincrement())

  // Ne jamais stocker un token brut en base (fuite DB → sessions volées)
  // On stocke son hash SHA-256 : inutilisable sans le token original
  tokenHash String   @unique

  // userId est la clé étrangère : cette colonne stocke l'id du User propriétaire
  // En SQL : INTEGER NOT NULL REFERENCES "User"(id)
  userId    Int

  // @relation(fields: [userId], references: [id])
  //   "userId dans cette table fait référence à id dans User"
  // onDelete: Cascade
  //   si le User est supprimé, tous ses RefreshTokens sont supprimés automatiquement
  //   sans ça, la suppression d'un User échouerait (violation de contrainte de clé étrangère)
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  expiresAt DateTime
  createdAt DateTime @default(now())
}

model Game {
  id      Int  @id @default(autoincrement())

  whiteId Int
  // Relation nommée "WhitePlayer" : obligatoire parce qu'on a DEUX clés étrangères vers User
  // dans le même modèle. Sans nom, Prisma ne peut pas distinguer les deux.
  // La même chaîne doit apparaître des deux côtés de la relation (ici dans User.gamesAsWhite aussi)
  white   User @relation("WhitePlayer", fields: [whiteId], references: [id])

  // Int? → nullable : null signifie que l'adversaire est l'IA (pas un vrai User)
  blackId Int?
  black   User? @relation("BlackPlayer", fields: [blackId], references: [id])

  // String sans "?" → NOT NULL en SQL : ce champ doit toujours avoir une valeur
  // Valeurs attendues : "ongoing" | "white_win" | "black_win" | "draw" | "ai_win"
  // ⚠️ Point ouvert : envisager un enum Prisma pour attraper les typos à la compilation
  result  String

  pgn          String?  // notation PGN complète, nullable tant que la partie est en cours
  durationSecs Int?
  isVsAi       Boolean  @default(false)
  createdAt    DateTime @default(now())

  // ⚠️ Points ouverts (décisions d'équipe en attente) :
  // - currentFen String? manquant (nécessaire pour reconnexion WebSocket)
  // - isVsAi est redondant avec blackId == null
}


// ─── COMMENTÉ (pas encore utilisé ou décision en attente) ─────────────────────
// Pour activer un modèle : décommenter le bloc + relancer "npx prisma migrate dev --name <nom>"

// model EloHistory {
//   id        Int      @id @default(autoincrement())
//   userId    Int
//   user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
//   gameId    Int
//   game      Game     @relation(fields: [gameId], references: [id])
//   eloBefore Int
//   eloAfter  Int
//   createdAt DateTime @default(now())
// }

// model Message {
//   id         Int      @id @default(autoincrement())
//   senderId   Int
//   sender     User     @relation("Sender", fields: [senderId], references: [id], onDelete: Cascade)
//   content    String
//   roomId     String?
//   receiverId Int?
//   createdAt  DateTime @default(now())
// }

// model Friendship {
//   id          Int      @id @default(autoincrement())
//   requesterId Int
//   requester   User     @relation("Requester", fields: [requesterId], references: [id], onDelete: Cascade)
//   receiverId  Int
//   receiver    User     @relation("Receiver", fields: [receiverId], references: [id], onDelete: Cascade)
//   status      String   // "pending" | "accepted"
//   createdAt   DateTime @default(now())
// }

// model Achievement {
//   id          Int    @id @default(autoincrement())
//   key         String @unique
//   label       String
//   description String?
//   users       UserAchievement[]
// }

// model UserAchievement {
//   id            Int         @id @default(autoincrement())
//   userId        Int
//   user          User        @relation(fields: [userId], references: [id], onDelete: Cascade)
//   achievementId Int
//   achievement   Achievement @relation(fields: [achievementId], references: [id])
//   unlockedAt    DateTime    @default(now())
//   @@unique([userId, achievementId]) // contrainte composite : combinaison (userId, achievementId) unique
// }

// model DataRequest {
//   id          Int       @id @default(autoincrement())
//   userId      Int
//   user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
//   type        String    // "export" | "deletion"
//   status      String    @default("pending")
//   createdAt   DateTime  @default(now())
//   completedAt DateTime?
// }
```

> **Note :** en Prisma, les commentaires sont `//` uniquement. Il n'y a pas de `/* */`. Pour commenter un bloc entier, commenter chaque ligne.

---

## Étape 3 — Mettre à jour `.gitignore`

Le dossier `backend/generated/` est généré automatiquement par `prisma generate`. Il ne doit pas être commité (lourd, toujours reconstruisible). Ajouter à `.gitignore` à la racine :

```
backend/generated/
```

---

## Étape 4 — Créer `PrismaService` et `PrismaModule`

### Pourquoi c'est différent de Prisma 5 / tutoriels classiques

La version installée est **Prisma 7** avec `@prisma/adapter-pg`. C'est l'approche "driver adapter" : au lieu d'utiliser son propre moteur de requêtes (un binaire Rust), Prisma délègue la connexion à la librairie native Node.js `pg` (node-postgres). Conséquences :

- Le `generator` utilise `provider = "prisma-client"` (et non `"prisma-client-js"`)
- Au moment d'instancier `PrismaClient`, on lui passe un objet `adapter` en option
- L'import vient de `'../../generated/prisma'` (notre output custom), et non `'@prisma/client'`

---

### `backend/src/prisma/prisma.service.ts`

Créer le dossier `backend/src/prisma/`, puis ce fichier :

```typescript
import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '../../generated/prisma';
import { PrismaPg } from '@prisma/adapter-pg';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  constructor() {
    // PrismaPg crée un pool de connexions vers PostgreSQL
    // connectionString lit DATABASE_URL depuis les variables d'environnement du process Node
    const adapter = new PrismaPg({
      connectionString: process.env.DATABASE_URL,
    });

    // On passe l'adapter au constructeur de PrismaClient
    // C'est ce qui relie Prisma au driver pg au lieu du moteur Rust intégré
    super({ adapter });
  }

  async onModuleInit() {
    // NestJS appelle cette méthode automatiquement au démarrage du module
    // On ouvre la connexion ici pour échouer vite si la DB est down
    await this.$connect();
  }
}
```

**`extends PrismaClient`** — PrismaService *est* un PrismaClient. Toutes ses méthodes (`this.user.findUnique(…)`, `this.game.create(…)`…) sont disponibles directement. Pas besoin d'instancier PrismaClient séparément.

**`implements OnModuleInit`** — interface NestJS qui oblige à définir `onModuleInit()`. NestJS l'appelle automatiquement au démarrage.

**`@Injectable()`** — décorateur NestJS qui marque cette classe comme injectable. Sans ça, NestJS ne peut pas l'injecter dans d'autres services.

---

### `backend/src/prisma/prisma.module.ts`

```typescript
import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

**`@Module({ providers, exports })`** — `providers` déclare les services que ce module instancie. `exports` les rend disponibles pour les modules qui importent `PrismaModule`.

**`@Global()`** — rend `PrismaModule` disponible dans toute l'application sans qu'il faille l'importer dans chaque module. Il suffit de l'importer *une fois* dans `AppModule`.  
Sans `@Global()` : chaque module (UserModule, GameModule…) devrait avoir `imports: [PrismaModule]`.  
Avec `@Global()` : `PrismaService` est injectable partout une fois `PrismaModule` importé dans `AppModule`.

---

### `backend/src/app.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
```

---

## Étape 5 — Première migration

Prérequis : le container `db` doit tourner.

```bash
# Démarrer uniquement le service db (plus rapide que tout démarrer)
docker compose up db -d

# Depuis backend/
npx prisma migrate dev --name init
```

**Ce que cette commande fait dans l'ordre :**

1. Se connecte à PostgreSQL via `DATABASE_URL`
2. Compare `schema.prisma` avec l'état actuel de la base (vide au premier run → tout est "nouveau")
3. Génère `backend/prisma/migrations/TIMESTAMP_init/migration.sql` — le SQL pur appliqué à la base
4. Applique ce SQL à PostgreSQL
5. Appelle automatiquement `prisma generate` pour mettre à jour le client TypeScript dans `backend/generated/prisma/`

Le SQL généré pour `User` ressemblera à :

```sql
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,                   -- SERIAL = autoincrement PostgreSQL
    "username" TEXT NOT NULL,
    "email" TEXT,                           -- nullable → pas de NOT NULL
    "passwordHash" TEXT,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "anonymized" BOOLEAN NOT NULL DEFAULT false,
    "gdprConsentAt" TIMESTAMP(3),
    "twoFactorSecret" TEXT,
    "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
```

> Ouvrir le fichier SQL généré et le lire. C'est un bon exercice pour voir la correspondance directe entre la syntaxe Prisma et le SQL réel.

**`migrate dev` vs `migrate deploy` :**
- `migrate dev` : génère *et* applique la migration, peut demander une confirmation interactive. **Dev uniquement.**
- `migrate deploy` : applique les migrations existantes sans prompt, ne génère rien. **CI/prod.** Le `Dockerfile` devrait appeler `migrate deploy` avant `npm run start` (le TODO est dans le Dockerfile).

---

## Étape 6 — Créer `.env.example`

À la racine du projet, créer `.env.example` avec des valeurs fictives (ce fichier est commité dans git) :

```bash
# Database
DATABASE_URL="postgresql://user:password@db:5432/transcendence?schema=public"
POSTGRES_USER=user
POSTGRES_PASSWORD=password
POSTGRES_DB_NAME=transcendence
```

---

## Étape 7 — Vérification

### 7a. Prisma Studio

```bash
# depuis backend/ (le container db doit tourner)
npx prisma studio
```

Ouvre `http://localhost:5555`. Les tables `User`, `RefreshToken`, `Game` doivent apparaître, toutes vides. Créer un User manuellement via l'interface pour tester les contraintes (username unique, etc.).

### 7b. Test de connexion dans le backend

Modifier temporairement `backend/src/app.service.ts` (à supprimer après le test) :

```typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';

@Injectable()
export class AppService {
  constructor(private prisma: PrismaService) {}

  async getHello(): Promise<string> {
    const count = await this.prisma.user.count();
    return `DB connectée. Users: ${count}`; // doit retourner 0
  }
}
```

Démarrer NestJS et appeler `GET http://localhost:3000` — doit répondre sans erreur.

### 7c. Test de persistance du volume

```bash
docker compose up -d    # démarrer
# créer un User via Prisma Studio
docker compose down     # arrêter
docker compose up -d    # redémarrer
# le User est toujours là → le volume postgres_data fonctionne
```

---

## Étape 8 — Dockerfile : ajouter `migrate deploy`

Le `Dockerfile` actuel a un TODO pour les migrations. L'ajouter avant le `CMD` :

```dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

RUN npx prisma generate

# Appliquer les migrations au démarrage (pas pendant le build : la DB n'est pas dispo à ce moment)
# Le CMD doit lancer migrate deploy puis NestJS
CMD ["sh", "-c", "npx prisma migrate deploy && npm run start:dev"]
```

> **Pourquoi pas pendant `docker build` ?** La base de données n'est pas accessible pendant la construction de l'image Docker. `prisma generate` (qui lit seulement le schema) peut tourner au build. `prisma migrate deploy` (qui se connecte à la DB) doit tourner au démarrage du container.

---

## Résumé des commandes utiles

```bash
# Depuis backend/

# Lancer la première migration (ou après chaque changement de schema)
npx prisma migrate dev --name <nom-court-descriptif>

# Régénérer le client TypeScript sans créer de migration
npx prisma generate

# Navigateur visuel de la DB
npx prisma studio

# En CI/prod : appliquer les migrations sans prompt interactif
npx prisma migrate deploy

# Vérifier la connexion et l'état des migrations
npx prisma migrate status
```

---

## Checklist de passation pour jmagand

Une fois ces étapes terminées :

- `PrismaService` est global. Pour l'utiliser dans n'importe quel Service :
  ```typescript
  constructor(private prisma: PrismaService) {}
  ```
  Pas d'import supplémentaire dans son module.

- Champs `User` utiles pour l'auth : `id`, `email`, `passwordHash`, `twoFactorEnabled`, `twoFactorSecret`, `isOnline`

- `RefreshToken.tokenHash` : stocker le hash SHA-256, jamais le token brut.

- Exemple : créer un User
  ```typescript
  const user = await this.prisma.user.create({
    data: {
      username: 'alice',
      email: 'alice@example.com',
      passwordHash: await bcrypt.hash(password, 12),
    },
  });
  ```

- Si doublon sur `email` ou `username`, Prisma lève `PrismaClientKnownRequestError` avec `code: 'P2002'`. À catcher dans les services.

---

*Dernière mise à jour : 2026-06-08 — branche `dev-back`*
