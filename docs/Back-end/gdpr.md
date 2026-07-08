# GDPR module — what's done, how it works, what's next

This is the single source of truth for the GDPR module (`backend/src/gdpr/`). It
covers the **GDPR Minor** requirement of the subject — let a user access, rectify
and erase their personal data — plus a plan for going further.

---

## 1. What's done

Three GDPR rights, exposed on the `User` resource. **The identity always comes
from the JWT (`req.user.id`), never from the URL** — a user can only ever touch
their own data.

| Verb | Route | GDPR right | Owned by | Effect |
|---|---|---|---|---|
| `GET` | `/users/me/gdpr` | Art. 15 / 20 — access + portability | **GDPR module** | Returns all personal data we hold, as JSON |
| `PATCH` | `/users/me` | Art. 16 — rectification | **Users module** | Updates `username` / `email` (rejects duplicates) |
| `DELETE` | `/users/me` | Art. 17 — right to erasure | **GDPR module** | **Anonymises** (soft delete) — never drops the row |

The GDPR module owns only the two rights that are *specific* to it (export and
erasure). Rectification (Art. 16) is an ordinary profile edit and is served by the
**Users module** — see [§2 "Cohabitation with the Users module"](#patch--rectification-served-by-the-users-module) for why it moved there.

All three are protected by the **global `JwtAuthGuard`** (registered as an
`APP_GUARD` in `app.module.ts`), so an unauthenticated call gets a 401 before it
reaches the controller.

**The one decision that defines this module:** we *never* run a SQL `DELETE` on a
`User` row. We anonymise instead. The reason is in `schema.prisma` — `Game.whiteId`
and `Game.blackId` are foreign keys to `User.id`. Deleting a user would either be
refused by Postgres or destroy the game history and stats of their **opponents**.
So "delete" = strip every re-identifying field (and every related token / friendship
/ avatar file), keep the row and its games. The games are retained under *legitimate
interest* — the opponents' game integrity. See the DELETE section in §2 for the full
mechanics and the GDPR rationale.

---

## 2. How the code works

### Layout

```
backend/src/gdpr/
├── gdpr.module.ts          → wires the controller + service together
├── gdpr.controller.ts      → 2 routes (GET export, DELETE anonymise), JWT-based
└── gdpr.service.ts         → the logic (Prisma queries)
```

The PATCH-rectification DTO is **not** here: it lives with the handler that owns
that route, in `backend/src/users/dto/update-user.dto.ts`.

(If the structure of a Nest module/controller/service is new to you, read
[`nestjs_overview.md`](./nestjs_overview.md) first — it uses *this*
module as its worked example.)

### GET — export (`exportData`)

We re-query the user with a **`select`** allow-list, not a `findUnique` + delete
of fields. That's deliberate: `select` is a *positive* list, so a secret can never
leak by accident — `passwordHash` and the refresh tokens simply aren't in it. If
we ever add personal data (messages, stats…), we extend the `select` on purpose.

The games are included so the export is genuinely complete (Art. 20 portability),
but only with non-sensitive fields (`id`, `result`, `createdAt`, opponent id).

### PATCH — rectification: served by the Users module

`PATCH /users/me` is **not** in the GDPR controller. Rectification (Art. 16) is, in
practice, an ordinary "edit my profile" operation, and the Users module already
implements it: `UsersController.updateMyProfile` → `UsersService.updateProfile`.

**Why it moved — the cohabitation problem.** The GDPR module originally declared its
*own* `@Patch('me')` (`GdprService.updateData`). But both controllers are annotated
`@Controller('users')`, so the two handlers mapped to the **exact same route**,
`PATCH /users/me`. NestJS does not error on a duplicate route — it registers both and
the **last-loaded module wins silently**. In `app.module.ts`, `GdprModule` is imported
*after* `UsersModule`, so the GDPR handler was shadowing the real profile update. A
latent bug: depending only on import order, one of the two `PATCH /users/me` handlers
was dead code.

**The fix (kept minimal).** The GDPR controller's `@Patch('me')` and the service's
`updateData()` were **removed**. There is now a single handler for that route, in the
Users module. The two methods were near-duplicates anyway — same `prisma.user.update`,
same `P2002 → 409 Conflict` mapping — so nothing of value was lost. GDPR keeps only
what is specific to it: export (Art. 15/20) and anonymisation (Art. 17).

The rectification behaviour is unchanged, it just lives elsewhere now. `username` /
`email` are `@unique`, so updating to a taken value makes Prisma throw `P2002`, which
`UsersService.updateProfile` catches and turns into a clean **409 Conflict** instead of
a 500:

```ts
catch (e) {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    throw new ConflictException(`Already in use: ${fields}`);
  }
  throw e;
}
```

The body is still validated by `UpdateUserDto` + the global `ValidationPipe`
(`whitelist: true` strips unknown fields, `forbidNonWhitelisted: true` 400s on them);
both fields are `@IsOptional`, so a PATCH can carry just one.

**Front-end note.** The response shape changed with the move: `PATCH /users/me` now
returns the Users payload (`id, username, email, avatarUrl, anonymized, status`)
instead of the old GDPR one (`username, email, anonymized, createdAt`). This is
transparent in practice — the profile page merges the response into its existing
state (`{ ...prev.user, ...updated }`), so `createdAt` is preserved from the prior
value and the extra fields are harmless.

### DELETE — anonymisation (`anonymize`)

The whole point, and the most careful method. The goal is an **irreversible
anonymisation**: keep the row and its `id` purely as a technical key, but strip
everything that could tie that id back to a real person.

```ts
if (user.anonymized) return { status: 'already_anonymized', id }; // idempotent

const anonUsername = `deleted_${randomUUID()}`; // NOT derived from the id

await this.prisma.$transaction([
  this.prisma.user.update({
    where: { id },
    data: {
      username: anonUsername,
      email: null,
      passwordHash: null,
      avatarUrl: null,
      status: 'offline',
      anonymized: true,
    },
  }),
  this.prisma.refreshToken.deleteMany({ where: { userId: id } }),      // kill sessions
  this.prisma.verificationToken.deleteMany({ where: { userId: id } }), // mail/reset tokens
  this.prisma.friendship.deleteMany({                                  // social graph
    where: { OR: [{ requesterId: id }, { receiverId: id }] },
  }),
]);

// avatar file lives on disk, not in the DB — best-effort unlink, outside the tx
if (user.avatarUrl && user.avatarUrl !== 'default_avatar.png') {
  await unlink(path.join(process.cwd(), 'uploads', user.avatarUrl)).catch(() => {});
}
```

Things to notice:

- **Random name, not `deleted_user_<id>`.** The old placeholder embedded the id in
  the username. We now use `deleted_<uuid>`: still unique for the `@unique`
  constraint, but it leaks nothing about the original account.
- **We strip *all* personal fields**, not just email/password: `avatarUrl` and
  `status` too, and the avatar file is removed from `uploads/` (the shared
  `default_avatar.png` is skipped).
- **We clear related records by hand.** `RefreshToken`, `VerificationToken` and
  `Friendship` are `onDelete: Cascade`, but the cascade only fires on a real row
  delete — since we *keep* the `User`, we delete them explicitly. The friend graph
  is personal data too, so it goes.
- **It's a transaction.** The `User` update and every related delete succeed or roll
  back together. The avatar file cleanup is *outside* the tx on purpose — the
  filesystem isn't transactional, and the DB is already the source of truth.
- **Idempotent.** A double-click or retry on an already-anonymised user returns a
  status, not a 500.
- **Games survive.** `whiteId`/`blackId` are untouched, so opponents' stats stay
  correct — the anonymised player just shows under a neutral name.

### Does keeping the `id` respect the GDPR?

Short answer: the `id` itself isn't the issue — what matters is
*re-identifiability* (Recital 26: "means reasonably likely to be used"). Once every
direct identifier on the row is gone and **no retained system maps `id → identity`**
(no stale backup/log), a bare integer is just an opaque key, i.e. anonymous data.

The honest caveat: the `Game` rows stay linked to the `id` (timestamps, opponent id,
`fen`/`moves`), which is *indirect* linkability — an opponent who knows when they
played could tie a game back to the id. So strictly this is **strong
pseudonymisation** for the game data, not perfect anonymity. We accept it under
**legitimate interest**: keeping the games is necessary to preserve *other players'*
game integrity. The stance to state plainly (e.g. at defence): "we anonymise the
account, keep the games for the opponents' integrity, and the `id` is only a
technical key with no mapping kept elsewhere."

A stricter posture (out of scope for now) would additionally detach the games
(`whiteId`/`blackId` nullable + `onDelete: SetNull`), or purge `fen`/`moves`, or do a
real delete.

### Schema support (no migration needed)

The schema was already built for this: `anonymized Boolean @default(false)`, `email`
`passwordHash` and `avatarUrl` are nullable, and `RefreshToken` / `VerificationToken`
/ `Friendship` all have `onDelete: Cascade`. Nothing to migrate.

---

## 3. Manual test (curl)

You need a valid access token (login via the auth module). The JWT travels by
cookie (`cookie-parser` is active) or `Authorization: Bearer`.

```bash
# 1) state before
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/users/me/gdpr

# 2) rectification — valid
curl -X PATCH -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"email":"new@mail.fr"}' http://localhost:3000/users/me
# invalid email → 400 ; already-taken value → 409

# 3) anonymise
curl -X DELETE -H "Authorization: Bearer $TOKEN" http://localhost:3000/users/me
# → { "status": "anonymized", "id": <id> }

# 4) re-GET → username "deleted_<uuid>" (NOT deleted_user_<id>), email null,
#    avatarUrl null, status "offline", anonymized true; refresh + verification
#    tokens and friendships gone; the avatar file removed from uploads/ ;
#    and the user's games are STILL there

# 5) idempotence → re-DELETE → { "status": "already_anonymized", id }

# 6) no token → 401
curl -X DELETE http://localhost:3000/users/me
```

What to assert every run: the export **never** contains `passwordHash`; a bad id
is a 404 not a 500; an invalid body is a 400; and after a DELETE the games survive
while every personal field, related token, friendship and the avatar file are gone.

### e2e tests (planned)

`backend/test/gdpr.e2e-spec.ts` (supertest + jest are already set up). The cases
that matter:

1. `GET` returns data and never exposes `passwordHash`.
2. `PATCH` rejects a malformed email (400) and a duplicate (409).
3. `DELETE` anonymises the row (random `deleted_<uuid>` name, `email` / `avatarUrl`
   nulled, `status` offline, `anonymized = true`), wipes refresh + verification
   tokens and friendships, removes the avatar file, and **keeps** the linked games.
4. `DELETE` on an already-anonymised user is idempotent (no 500).
5. `GET`/`DELETE` without a token → 401.

Case 3 is the best proof to the evaluator that erasure is thorough *and* still
preserves game integrity.

---

## 4. What's next — to discuss

What we have satisfies the *Minor* requirement cleanly. The open question is how
far we want to push toward a genuinely professional, "fully GDPR-aligned" posture.
Four directions, roughly in order of effort/value — **let's decide together which
ones are in scope** for the project vs. nice-to-have.

### A. Cookie consent

We set a JWT cookie. Strictly-necessary auth cookies don't legally require
consent, but anything else (analytics, preferences) does. To discuss:

- Do we ship **any** non-essential cookie? If not, the honest move is a short
  banner stating "essential cookies only" rather than a fake consent dialog.
- If we add analytics later, we need a real consent gate (opt-in, refusable,
  re-settable) **before** those cookies are set.
- Document the auth cookie's attributes as part of this: `HttpOnly`, `Secure`,
  `SameSite`. That's both security and transparency.

### B. Privacy Policy + Terms of Service + consent tracking

The legal counterpart to the technical module:

- A **Privacy Policy** page (what we collect, why, how long, the user's rights and
  how to exercise them — which is literally these three endpoints) and a **ToS**
  page.
- **Consent tracking at sign-up**: the schema already has a commented-out
  `gdprConsentAt DateTime?`. Uncommenting it (one migration) lets us record that a
  user accepted the policy and when. This is the bridge between the legal pages and
  the code.

### C. Immediate session revocation on delete

Today we delete the **refresh** tokens, which stops *renewal* — but a stateless
**access** token stays valid until it expires (short-lived, but non-zero). To
discuss with **jmagand** (he owns the JWT layer):

- Is "can't renew" good enough, or do we want true immediate revocation?
- If immediate: a token **blacklist / revocation list** checked by the guard, or
  much shorter access-token TTL.
- Confirm the auth layer refuses login for a `passwordHash = null` (anonymised)
  account — the account must be genuinely dead.

### D. Data minimisation & retention

The "pro" posture, and the part most teams skip:

- **Minimisation audit** — list every personal field we actually store and justify
  each. If we don't use it, don't store it.
- **Retention** — define how long data lives (e.g. purge stale anonymised rows,
  expire old refresh tokens, cap log retention) rather than keeping everything
  forever.
- **Make the export reflect reality** — every time we add a personal field
  anywhere, it must appear in the `select` of `exportData`. Worth a checklist or a
  test so the export never silently goes stale.

---

## 5. Boundaries with the rest of the project

- **Users module** — owns `PATCH /users/me` (rectification, Art. 16) via
  `UsersService.updateProfile`, plus profile read, avatar and friends. The GDPR
  module deliberately does *not* re-implement rectification: a single handler owns
  that route to avoid the duplicate-route shadowing described in §2.
- **Privacy Policy / ToS pages** = a separate deliverable (front + content), not
  this module. This module makes them *enforceable*; `gdprConsentAt` is the link.
- **Front** — a "Export my data" / "Delete my account" UI hitting these three
  routes, with client-side validation mirroring the DTO. Separate, sync with the
  front team.
- **Stats / Game** — owned by mchemari. Anonymisation only guarantees a neutral
  name; don't touch the stats queries.
- **RefreshToken / JWT** — owned by jmagand. We delete tokens on anonymisation but
  don't issue or rotate them here.
