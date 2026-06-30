# Database & Prisma — team reference

Everything you need to work with the database on the back end: what Prisma is, how
the schema maps to the real tables, how to query it from a Nest service, the
migration workflow, and how to set it up from scratch. Written for someone who's
never touched the DB on this project.

> ⚠️ This note documents the **real schema on `dev-back`** — i.e. what's actually
> in `backend/prisma/schema.prisma` and migrated today. We grow the schema as we
> need it, so some models are still minimal and a few "planned" models from older
> docs aren't in yet (and some will be reworked or dropped). The gaps are flagged
> in §8 so nobody builds on something that isn't really there.

---

## 1. The big picture (start here if DBs are new to you)

A **relational database** is a set of tables. A table is a spreadsheet: rows are
records, columns are fields, and tables reference each other by id (a *foreign
key* — FK).

An **ORM** (Object-Relational Mapper) lets you write TypeScript instead of raw
SQL. You describe your tables once in a schema file, and the ORM gives you a typed
client that writes the SQL for you.

**Prisma** is our ORM. It has two jobs:

- `prisma migrate` — reads `schema.prisma`, generates a SQL migration, applies it
  to PostgreSQL.
- `prisma generate` — generates a fully typed TypeScript client (`PrismaClient`)
  from the schema.

What this means for you day to day: you never write `SELECT * FROM "User" WHERE …`.
You write `prisma.user.findUnique({ where: { id } })` and TypeScript catches your
typos before the code even runs.

---

## 2. How everything connects

```
backend/prisma/schema.prisma          ← the single source of truth
        │
        ├── prisma migrate ──► PostgreSQL tables (where real data lives)
        │
        └── prisma generate ─► PrismaClient (TS types + query builder)
                                     │
                               PrismaService   (thin Nest wrapper, @Global)
                                     │
                      injected into any service via the constructor
                      (AuthService, GdprService, GameService, …)
```

Change the schema → run a migration → **both** the database and the TypeScript
types update. The schema drives everything.

---

## 3. The schema today, model by model

The real `schema.prisma`. Postgres via the **driver adapter** (`@prisma/adapter-pg`),
so the `datasource` block only declares the provider — the connection string is
passed in code (see §5), not in the schema.

```prisma
datasource db {
  provider = "postgresql"
}
generator client {
  provider = "prisma-client-js"
}
```

### `User` — the core identity (everyone touches this)

```prisma
model User {
  id           Int      @id @default(autoincrement())
  username     String   @unique
  email        String?  @unique   // nullable: wiped on GDPR anonymisation
  passwordHash String?            // bcrypt hash, never the raw password; nullable for GDPR
  anonymized   Boolean  @default(false)   // true after GDPR "right to be forgotten"
  createdAt    DateTime @default(now())

  gamesAsWhite  Game[]         @relation("WhitePlayer")
  gamesAsBlack  Game[]         @relation("BlackPlayer")
  refreshTokens RefreshToken[]
}
```

- `@id @default(autoincrement())` — primary key, Postgres assigns it.
- `@unique` on `username`/`email` — the DB rejects a duplicate `INSERT`/`UPDATE`
  with error **P2002**, which we catch in services (see §6). It also creates an
  index, so `WHERE email = …` is fast.
- `email`/`passwordHash` are **nullable on purpose** so GDPR anonymisation can wipe
  them without deleting the row (which would break game history — see `Game`).
- The relation fields (`gamesAsWhite`, …) create **no column** — they're virtual,
  used by Prisma to power `include`/`select`.

### `RefreshToken` — owned by jmagand (auth)

```prisma
model RefreshToken {
  id        Int    @id @default(autoincrement())
  tokenHash String @unique   // store the HASH of the token, never the raw value
  userId    Int
  user      User   @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

- We only ever store the **hash** of a refresh token — a DB leak must not hand out
  usable sessions.
- `onDelete: Cascade` — if a User row were ever deleted, its tokens go with it.
  (We don't hard-delete users; GDPR deletes the tokens explicitly on anonymise.)

### `Game` — owned by pibreiss (game logic) + mvachon (stats/3D)

```prisma
model Game {
  id        Int      @id @default(autoincrement())
  whiteId   Int
  white     User     @relation("WhitePlayer", fields: [whiteId], references: [id])
  blackId   Int
  black     User     @relation("BlackPlayer", fields: [blackId], references: [id])
  result    String            // "ongoing" | "white_win" | "black_win" | "draw" | "canceled"
  fen       String[]          // one FEN per half-move → full replay of the board
  moves     String[]          // one UCI string per move ("e2e4"), optional, for analysis
  createdAt DateTime @default(now())
}
```

- Two FKs point to `User`, so the relations **must be named** (`"WhitePlayer"` /
  `"BlackPlayer"`) — Postgres can't have two anonymous FKs to the same table.
- `fen` and `moves` are Postgres **arrays** (`String[]`): the game stores its whole
  history, so a game can be replayed or resumed from any point.
- `result` is a plain `String` for now — see §8, it's a candidate for a Prisma
  `enum`.

### `Friendship` — pre-wired for the social feature

```prisma
model Friendship {
  id          Int    @id @default(autoincrement())
  requesterId Int
  requester   User   @relation("Requester", fields: [requesterId], references: [id], onDelete: Cascade)
  receiverId  Int
  receiver    User   @relation("Receiver", fields: [receiverId], references: [id], onDelete: Cascade)
  status      String // "pending" | "accepted"
}
```

> ⚠️ **This model isn't wired correctly yet** — see §8. It's in the file as a
> placeholder for the friends feature, but the `User` side of the relation is
> currently broken, so don't rely on it until that's fixed.

---

## 4. Relations at a glance

```
User ───< RefreshToken          (1 user → many tokens)
User ───< Game (as white)
User ───< Game (as black)
User ──── Friendship  (planned: as requester / as receiver)
```

---

## 5. The glue — `PrismaService` in NestJS

Written once (oelleaum); everyone else just injects it. It extends `PrismaClient`,
opens the connection on startup and closes it on shutdown, and uses the Postgres
driver adapter to get its connection string from `DATABASE_URL`:

```ts
// backend/src/prisma/prisma.service.ts
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  }
  async onModuleInit()    { await this.$connect(); }
  async onModuleDestroy() { await this.$disconnect(); }
}
```

```ts
// backend/src/prisma/prisma.module.ts
@Global()                         // makes PrismaService injectable everywhere…
@Module({
  providers: [PrismaService],
  exports:   [PrismaService],     // …as long as it's exported
})
export class PrismaModule {}
```

Because `PrismaModule` is `@Global`, you import it **once** in `AppModule` and then
inject `PrismaService` anywhere without re-importing. (For how modules/services
fit together, see [`../Back-end/nestjs_overview.md`](../Back-end/nestjs_overview.md).)

---

## 6. Using Prisma from your service

Declare it in the constructor and query. A tour of the patterns you'll actually
use, all against real models:

```ts
@Injectable()
export class SomeService {
  constructor(private readonly prisma: PrismaService) {}

  // findUnique — by a @unique field; returns the row or null
  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  // select — a POSITIVE allow-list: a secret can never leak by accident
  exportUser(id: number) {
    return this.prisma.user.findUnique({
      where: { id },
      select: { username: true, email: true, createdAt: true }, // no passwordHash
    });
  }

  // create — insert a game
  startGame(whiteId: number, blackId: number) {
    return this.prisma.game.create({
      data: { whiteId, blackId, result: 'ongoing', fen: [], moves: [] },
    });
  }

  // update — append the latest move/FEN and set the result
  finishGame(id: number, fen: string[], moves: string[]) {
    return this.prisma.game.update({
      where: { id },
      data: { fen, moves, result: 'white_win' },
    });
  }

  // include — pull related rows (e.g. a game with both players' usernames)
  gameWithPlayers(id: number) {
    return this.prisma.game.findUnique({
      where: { id },
      include: {
        white: { select: { id: true, username: true } },
        black: { select: { id: true, username: true } },
      },
    });
  }

  // deleteMany — e.g. kill every session of a user on logout/anonymise
  killSessions(userId: number) {
    return this.prisma.refreshToken.deleteMany({ where: { userId } });
  }

  // $transaction — all-or-nothing (used by GDPR anonymise: update user + wipe tokens)
  anonymise(id: number) {
    return this.prisma.$transaction([
      this.prisma.user.update({ where: { id }, data: { email: null, anonymized: true } }),
      this.prisma.refreshToken.deleteMany({ where: { userId: id } }),
    ]);
  }
}
```

**Handling the unique-constraint error.** Writing a duplicate `username`/`email`
makes Prisma throw `P2002`. Catch exactly that and turn it into a clean HTTP error
instead of a 500:

```ts
try {
  return await this.prisma.user.update({ where: { id }, data: dto });
} catch (e) {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    throw new ConflictException('username or email already in use'); // 409
  }
  throw e;
}
```

(This is exactly what the GDPR module does — see [`../Back-end/gdpr.md`](../Back-end/gdpr.md).)

---

## 7. Setup & migrations

### The migration workflow (the one you'll use most)

Whenever you change `schema.prisma`:

```bash
make migrate-dev      # → prisma migrate dev : diffs the schema, writes a SQL
                      #   migration under backend/prisma/migrations/, applies it,
                      #   and regenerates the TS client
```

Then **commit the generated `prisma/migrations/` files** — they're the shared,
ordered history of the DB. A teammate just runs the app and the new migration
applies automatically. In prod/CI, migrations run non-interactively via
`prisma migrate deploy` (wrapped by `make migrate`, run on container start before
Nest boots).

### Makefile targets

| Command | What it does |
|---|---|
| `make migrate-dev` | create + apply a new migration from schema changes (asks for a name). |
| `make migrate` | apply pending migrations without prompting (`migrate deploy`) — prod/CI. |
| `make db-shell` | open a `psql` shell in the dev DB container to inspect tables. |
| `make db-reset` | wipe the dev DB and re-apply every migration. **Deletes all dev data.** |
| `make check-db` | launch **Prisma Studio** (visual DB browser) via the `tools` profile. |

### From-scratch setup (already done, here for reference)

- **Postgres** runs as the `db` service in `docker-compose.dev.yml`
  (`postgres:17-alpine`, port 5432, named volume `postgres_data` for persistence,
  a `pg_isready` healthcheck; `backend` waits on `db` being healthy).
- **`.env`** holds `DATABASE_URL`, `POSTGRES_USER`, `POSTGRES_PASSWORD`,
  `POSTGRES_DB` (template in `.env.example`). `DATABASE_URL` is what
  `PrismaService` feeds to the driver adapter.
- First time on a fresh DB: `make dev` (starts db + backend + frontend), wait for
  `db` healthy, then `make migrate-dev` (name it `init`), and commit the migration.
- Verify with `make check-db` (Prisma Studio) or `make db-shell` (`\dt` lists
  tables).

---

## 8. Known gaps & decisions (read before you build on the schema)

We add to the schema as features need it, so the current file has rough edges.
Flagged here so they get fixed/decided, not silently inherited.

> 🔴 **`Friendship` doesn't compile as written.** `User` declares
> `friendships Friendship[]` **twice**, and the two `Friendship` relations
> (`"Requester"` / `"Receiver"`) have **no matching named back-relations** on
> `User`. Before the friends feature, `User` needs two distinct named fields, e.g.
> `friendsSent Friendship[] @relation("Requester")` and
> `friendsRecv Friendship[] @relation("Receiver")`. Until then, treat `Friendship`
> as not-really-there.

> 🟠 **`RefreshToken` has no `expiresAt` / `createdAt`.** Both are commented out in
> the schema. jmagand's token-expiry / cleanup logic can't work until they're
> uncommented and migrated.

> 🟠 **`Game.blackId` is non-nullable** — so a game **vs the AI cannot be stored**
> (there's no human black player). The schema comment says we decided not to send
> bot games to the back; if that holds, fine. If we ever want to persist
> vs-AI games or stats, `blackId` must become `Int?` (+ a nullable `black`
> relation). Decide before the stats module.

> 🟠 **`result: String`** is stringly-typed — `"white_win"`, `"White win"`,
> `"whitewon"` all insert silently. A Prisma `enum GameResult { ongoing white_win
> black_win draw canceled }` would catch typos at compile time. Low effort, high
> value.

> 🟡 **`gdprConsentAt` and a `VerificationToken` model are commented out.** The
> first is the hook for Privacy-Policy consent tracking (see `gdpr.md` §4); the
> second is for email validation / password reset (2FA). Uncomment + migrate when
> those features land.

> 🟡 **Planned models aren't in yet.** Earlier docs described `EloHistory`,
> `Message`, `Achievement` / `UserAchievement` and `DataRequest`. None are in the
> real schema, and some will be **reworked or dropped**. Implement each one (with
> its own migration) when its feature actually starts — don't add them
> speculatively.
