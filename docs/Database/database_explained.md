# Database & Prisma — Team Reference

Written by oelleaum. If something is unclear or wrong, open an issue or ping on Discord.

---

## 1. The Big Picture (start here if you've never used a DB)

**A relational database** is a set of tables. Each table is like a spreadsheet: rows are records, columns are fields, and tables can reference each other via IDs (those references are called *foreign keys*).

**An ORM** (Object-Relational Mapper) lets you write TypeScript instead of raw SQL. You describe your tables in a schema file, and the ORM generates a typed client that handles the SQL for you.

**Prisma** is the ORM we use. Its two jobs:
- `prisma migrate dev` — reads `schema.prisma`, generates a SQL migration file, and applies it to the database
- `prisma generate` — generates a fully typed TypeScript client (`PrismaClient`) from the schema

**Why this matters for you:** you will never write `SELECT * FROM users WHERE…`. You will write `prisma.user.findUnique({ where: { id } })` and TypeScript will catch your typos.

---

## 2. How Everything Connects

```
backend/prisma/schema.prisma
        │
        ├── prisma migrate dev ──► PostgreSQL tables (real data lives here)
        │
        └── prisma generate ──────► PrismaClient (TypeScript types + query builder)
                                          │
                                    NestJS PrismaService
                                    (a thin wrapper that NestJS manages)
                                          │
                        injected into any Service via the constructor
                        (UserService, GameService, MessageService, etc.)
```

The schema is the single source of truth. Change the schema → run `migrate dev` → the DB and the TypeScript types both update.

---

## 3. Setting Up PrismaService in NestJS

This is the glue between NestJS and Prisma. You write it once (oelleaum's job), and everyone else just injects it.

```typescript
// backend/src/prisma/prisma.service.ts
import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '../../generated/prisma';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  async onModuleInit() {
    await this.$connect();
  }
}
```

```typescript
// backend/src/prisma/prisma.module.ts
import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global()  // makes PrismaService available everywhere without re-importing
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

To use Prisma in your own service, just declare it in the constructor:

```typescript
@Injectable()
export class UserService {
  constructor(private prisma: PrismaService) {}

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }
}
```

---

## 4. The Migration Workflow

Every time you change `schema.prisma`, run:

```bash
# From backend/
npx prisma migrate dev --name describe-your-change
```

This does three things automatically:
1. Computes the diff between the old and new schema
2. Writes a SQL file to `backend/prisma/migrations/`
3. Applies it to the local database

Then run `npx prisma generate` to regenerate the TypeScript client.

> In production (`make` / Docker), migrations run automatically via `npx prisma migrate deploy` before NestJS starts.

---

## 5. Schema — Model by Model

Here is every table, who owns it, and what it does.

### `User` — owned by: everyone touches this

The core identity table. Every authenticated person in the app is one row.

```prisma
model User {
  id               Int       @id @default(autoincrement())
  username         String    @unique
  email            String?   @unique  // nullable: wiped on GDPR deletion
  passwordHash     String?            // bcrypt hash, never the raw password
  avatarUrl        String?
  isOnline         Boolean   @default(false)
  anonymized       Boolean   @default(false)   // true after GDPR "right to be forgotten"
  gdprConsentAt    DateTime?                    // when the user accepted the Privacy Policy
  twoFactorSecret  String?                      // TOTP secret (null = 2FA disabled)
  twoFactorEnabled Boolean   @default(false)
  createdAt        DateTime  @default(now())
  // ... relations below
}
```

Key points:
- `email` and `passwordHash` are nullable so we can wipe them without deleting the row (GDPR)
- `anonymized: true` signals that this user's personal data has been erased
- `twoFactorSecret` is the TOTP seed for authenticator apps (mchemari)

---

### `RefreshToken` — owned by: jmagand (Auth)

When a user logs in, they get two tokens: a short-lived access token (JWT, ~15min) and a long-lived refresh token (~7 days). This table stores the refresh tokens so we can invalidate them on logout.

```prisma
model RefreshToken {
  id        Int      @id @default(autoincrement())
  tokenHash String   @unique  // SHA-256 of the actual token — never store the raw value
  userId    Int
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  expiresAt DateTime
  createdAt DateTime @default(now())
}
```

`onDelete: Cascade` means if the User row is deleted, all their tokens are deleted too (no orphaned rows).

---

### `Game` — owned by: pibreiss (game logic), mvachon (3D + stats)

One row per chess game. Links two players (or one player vs the AI).

```prisma
model Game {
  id           Int      @id @default(autoincrement())
  whiteId      Int
  white        User     @relation("WhitePlayer", fields: [whiteId], references: [id])
  blackId      Int?                    // null means the opponent is the AI
  black        User?    @relation("BlackPlayer", fields: [blackId], references: [id])
  result       String                  // "white_win" | "black_win" | "draw" | "ai_win"
  pgn          String?                 // full game notation (for replay/export)
  durationSecs Int?                    // how long the game lasted
  isVsAi       Boolean  @default(false)
  createdAt    DateTime @default(now())
}
```

The `User` model references this via two named relations (`"WhitePlayer"`, `"BlackPlayer"`) because one table can't have two unnamed foreign keys to the same table.

---

### `EloHistory` — owned by: mvachon (game statistics)

Records the Elo rating change for each player after each game. This gives you a full audit trail and lets you draw a rating graph over time.

```prisma
model EloHistory {
  id        Int      @id @default(autoincrement())
  userId    Int
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  gameId    Int
  game      Game     @relation(fields: [gameId], references: [id])
  eloBefore Int      // rating before the game
  eloAfter  Int      // rating after the game
  createdAt DateTime @default(now())
}
```

Example: Alice beats Bob. Two rows are inserted — one for Alice (+15), one for Bob (−15).

---

### `Message` — owned by: mchemari (chat)

Stores both direct messages (DMs) and room messages in a single table. The `roomId` / `receiverId` fields determine which kind it is.

```prisma
model Message {
  id         Int      @id @default(autoincrement())
  senderId   Int
  sender     User     @relation("Sender", fields: [senderId], references: [id], onDelete: Cascade)
  content    String
  roomId     String?   // non-null = room/channel message (e.g. "game_42", "lobby")
  receiverId Int?      // non-null = direct message to this user
  createdAt  DateTime  @default(now())
}
```

One of `roomId` or `receiverId` will be set, never both. This avoids creating two separate tables for essentially the same data.

---

### `Friendship` — owned by: mchemari (social)

Models the friend request / acceptance flow between two users.

```prisma
model Friendship {
  id          Int    @id @default(autoincrement())
  requesterId Int    // the user who sent the request
  requester   User   @relation("Requester", fields: [requesterId], references: [id], onDelete: Cascade)
  receiverId  Int    // the user who received it
  receiver    User   @relation("Receiver", fields: [receiverId], references: [id], onDelete: Cascade)
  status      String // "pending" | "accepted"
}
```

To get all friends of a user, query where `requesterId = userId OR receiverId = userId` AND `status = "accepted"`.

---

### `Achievement` + `UserAchievement` — owned by: mchemari (gamification)

A classic *catalog + join table* pattern for many-to-many relationships. `Achievement` holds the definitions; `UserAchievement` records who unlocked what.

```prisma
model Achievement {
  id          Int    @id @default(autoincrement())
  key         String @unique  // e.g. "first_win", "win_streak_5"
  label       String          // displayed in the UI
  description String?
}

model UserAchievement {
  id            Int         @id @default(autoincrement())
  userId        Int
  user          User        @relation(...)
  achievementId Int
  achievement   Achievement @relation(...)
  unlockedAt    DateTime    @default(now())

  @@unique([userId, achievementId])  // prevents the same achievement being awarded twice
}
```

The `@@unique` constraint is a database-level guarantee — even if there's a bug in the code that tries to insert a duplicate, the DB will reject it.

---

### `DataRequest` — owned by: oelleaum (GDPR)

Users have the right to export their data or request deletion (GDPR Article 17 / 20). This table queues those requests for processing.

```prisma
model DataRequest {
  id          Int       @id @default(autoincrement())
  userId      Int
  user        User      @relation(...)
  type        String    // "export" | "deletion"
  status      String    @default("pending") // "pending" | "completed"
  createdAt   DateTime  @default(now())
  completedAt DateTime?
}
```

---

## 6. Relations — Visual Overview

```
User ──────────────── RefreshToken  (1 user → many tokens)
     ──────────────── Game (as white)
     ──────────────── Game (as black, nullable)
     ──────────────── EloHistory
     ──────────────── Message (as sender)
     ──────────────── Friendship (as requester)
     ──────────────── Friendship (as receiver)
     ──────────────── UserAchievement
     ──────────────── DataRequest

Game ──────────────── EloHistory

Achievement ────────── UserAchievement
```

---

## 7. Concrete Query Examples — Per Module

### jmagand — Auth (login + refresh token)

```typescript
// 1. Find user by email to verify password
const user = await this.prisma.user.findUnique({
  where: { email: 'alice@example.com' },
});
// user is typed: { id, username, email, passwordHash, ... } | null

// 2. Store a new refresh token after login
await this.prisma.refreshToken.create({
  data: {
    tokenHash: hashedToken,        // SHA-256 of the raw token
    userId: user.id,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
  },
});

// 3. Invalidate all tokens on logout
await this.prisma.refreshToken.deleteMany({
  where: { userId: user.id },
});
```

---

### pibreiss — Game Logic (create game, fetch state)

```typescript
// 1. Start a new player-vs-player game
const game = await this.prisma.game.create({
  data: {
    whiteId: player1Id,
    blackId: player2Id,
    result: 'ongoing',   // ⚠️ see Open Design Questions — "result" vs "status"
  },
});

// 2. Start a game vs the AI
const game = await this.prisma.game.create({
  data: {
    whiteId: playerId,
    blackId: null,
    isVsAi: true,
    result: 'ongoing',
  },
});

// 3. Fetch a game with both player usernames (for the UI header)
const game = await this.prisma.game.findUnique({
  where: { id: gameId },
  include: {
    white: { select: { id: true, username: true, avatarUrl: true } },
    black: { select: { id: true, username: true, avatarUrl: true } },
  },
});
// game.white.username, game.black?.username are now available

// 4. Record the game result when it ends
await this.prisma.game.update({
  where: { id: gameId },
  data: {
    result: 'white_win',
    durationSecs: 342,
    pgn: '1. e4 e5 2. Nf3 ...',
  },
});
```

---

### mvachon — Game Statistics + Leaderboard

```typescript
// 1. Record Elo change after a game (insert two rows: one per player)
await this.prisma.eloHistory.createMany({
  data: [
    { userId: whiteId, gameId, eloBefore: 1200, eloAfter: 1215 },
    { userId: blackId, gameId, eloBefore: 1185, eloAfter: 1170 },
  ],
});

// 2. Get the full rating history for a user (for a chart)
const history = await this.prisma.eloHistory.findMany({
  where: { userId },
  orderBy: { createdAt: 'asc' },
  select: { eloAfter: true, createdAt: true },
});

// 3. Count total games played by a user
const stats = await this.prisma.game.aggregate({
  where: {
    OR: [{ whiteId: userId }, { blackId: userId }],
  },
  _count: { id: true },
});
// stats._count.id = total games

// 4. Count wins
const wins = await this.prisma.game.count({
  where: {
    OR: [
      { whiteId: userId, result: 'white_win' },
      { blackId: userId, result: 'black_win' },
    ],
  },
});
```

---

### mchemari — Chat, Friends, Achievements

```typescript
// 1. Send a direct message
await this.prisma.message.create({
  data: {
    senderId: fromUserId,
    receiverId: toUserId,
    content: 'GG!',
    // roomId omitted = DM
  },
});

// 2. Send a room message (e.g. lobby chat)
await this.prisma.message.create({
  data: {
    senderId: fromUserId,
    roomId: 'lobby',
    content: 'anyone up for a game?',
  },
});

// 3. Get all accepted friends of a user
const friendships = await this.prisma.friendship.findMany({
  where: {
    OR: [
      { requesterId: userId, status: 'accepted' },
      { receiverId: userId, status: 'accepted' },
    ],
  },
  include: {
    requester: { select: { id: true, username: true, avatarUrl: true } },
    receiver:  { select: { id: true, username: true, avatarUrl: true } },
  },
});

// 4. Send a friend request
await this.prisma.friendship.create({
  data: { requesterId: fromId, receiverId: toId, status: 'pending' },
});

// 5. Accept a friend request
await this.prisma.friendship.update({
  where: { id: friendshipId },
  data: { status: 'accepted' },
});

// 6. Unlock an achievement (safe — @@unique prevents duplicates)
await this.prisma.userAchievement.create({
  data: { userId, achievementId },
}).catch(() => { /* already unlocked, ignore */ });
```

---

### oelleaum — GDPR (export + anonymization)

```typescript
// 1. User requests their data be deleted
await this.prisma.dataRequest.create({
  data: { userId, type: 'deletion' },
});

// 2. Process the deletion: wipe PII, keep the row for referential integrity
await this.prisma.user.update({
  where: { id: userId },
  data: {
    email:           null,
    passwordHash:    null,
    avatarUrl:       null,
    twoFactorSecret: null,
    anonymized:      true,
    username:        `deleted_${userId}`,  // keep username non-null (DB constraint)
  },
});

// 3. Mark the request as completed
await this.prisma.dataRequest.update({
  where: { id: requestId },
  data: { status: 'completed', completedAt: new Date() },
});

// 4. Export: collect all data for a user (GDPR Article 20)
const userData = await this.prisma.user.findUnique({
  where: { id: userId },
  include: {
    gamesAsWhite: true,
    gamesAsBlack: true,
    sentMessages: true,
    eloHistory:   true,
    achievements: { include: { achievement: true } },
  },
});
```

---

## 8. Open Design Questions

These are real gaps in the current schema that need a team decision before the relevant modules are implemented. They are listed here so they get discussed, not forgotten.

> **⚠️ `Game.status` is missing**
>
> The current schema has only `result` (e.g. `"white_win"`), but `result` only makes sense once a game ends. How does the backend know whether a game is currently in progress, abandoned, or finished?
>
> **Proposed fix:** add `status String @default("ongoing")` — values `"ongoing" | "finished" | "abandoned"`. The `result` field stays for the outcome. Impacts: pibreiss (game logic), jmagand (WebSocket reconnection logic).

---

> **⚠️ `Game.currentFen` is missing**
>
> FEN is the string that encodes the full board state at any moment (e.g. `rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1`). Without storing it, a player who disconnects and reconnects cannot resume their game — the backend has no idea what the board looks like.
>
> **Proposed fix:** add `currentFen String?` to `Game`, updated by NestJS after every validated move. Impacts: pibreiss (game service), jmagand (WebSocket reconnect).

---

> **⚠️ `Move` model is missing**
>
> The original spec (CLAUDE.md) included a `Move` table: `(id, gameId, playerId, from, to, fen, moveNumber, playedAt)`. Without it:
> - No match history page
> - No game replay
> - The game statistics module (mvachon, +1pt) has much less data to work with
>
> **Proposed fix:** add the `Move` model before pibreiss starts the game-logic module. Discuss with mvachon whether he needs it for his stats module.

---

> **⚠️ `isVsAi` is redundant**
>
> `blackId: null` already means "no human opponent = vs AI". Having both `blackId IS NULL` and `isVsAi = true` creates two sources of truth that can get out of sync.
>
> **Proposed fix:** remove `isVsAi`, derive the vs-AI case from `blackId IS NULL`. Simple one-liner change.

---

> **⚠️ `User.elo` is missing**
>
> `EloHistory` records the history of rating changes, but there is no field for the *current* Elo on `User`. To show a player's rating you'd have to find their last `EloHistory` row, which is an extra query.
>
> **Proposed fix:** add `elo Int @default(1200)` to `User`, updated atomically alongside the `EloHistory` insert after each game. Simpler reads, small denormalization trade-off.

---

> **⚠️ `result: String` should be a Prisma enum**
>
> String fields for fixed sets of values are error-prone (`"White_Win"`, `"white win"`, `"whitewon"` all silently insert). Prisma supports enums:
>
> ```prisma
> enum GameResult {
>   ongoing
>   white_win
>   black_win
>   draw
>   ai_win
> }
> ```
>
> This catches typos at compile time. Low-effort change, high value.

---

> **⚠️ `Friendship.createdAt` is missing**
>
> All other models have `createdAt`. `Friendship` doesn't. This makes it impossible to show "friends since…" in the profile UI and makes debugging harder.
>
> **Proposed fix:** add `createdAt DateTime @default(now())` to `Friendship`.

---

*Last updated: 2026-06-08 — oelleaum*
