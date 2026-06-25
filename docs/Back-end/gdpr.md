# GDPR module — what's done, how it works, what's next

This is the single source of truth for the GDPR module (`backend/src/gdpr/`). It
covers the **GDPR Minor** requirement of the subject — let a user access, rectify
and erase their personal data — plus a plan for going further.

---

## 1. What's done

Three endpoints on the `User` resource, one per GDPR right. **The identity always
comes from the JWT (`req.user.id`), never from the URL** — a user can only ever
touch their own data.

| Verb | Route | GDPR right | Effect |
|---|---|---|---|
| `GET` | `/users/me/gdpr` | Art. 15 / 20 — access + portability | Returns all personal data we hold, as JSON |
| `PATCH` | `/users/me` | Art. 16 — rectification | Updates `username` / `email` (rejects duplicates) |
| `DELETE` | `/users/me` | Art. 17 — right to erasure | **Anonymises** (soft delete) — never drops the row |

All three are protected by the **global `JwtAuthGuard`** (registered as an
`APP_GUARD` in `app.module.ts`), so an unauthenticated call gets a 401 before it
reaches the controller.

**The one decision that defines this module:** we *never* run a SQL `DELETE` on a
`User` row. We anonymise instead. The reason is in `schema.prisma` — `Game.whiteId`
and `Game.blackId` are foreign keys to `User.id`. Deleting a user would either be
refused by Postgres or destroy the game history and stats of their **opponents**.
So "delete" = neutralise the personal fields, keep the row.

---

## 2. How the code works

### Layout

```
backend/src/gdpr/
├── gdpr.module.ts          → wires the controller + service together
├── gdpr.controller.ts      → the 3 routes, JWT-based
├── gdpr.service.ts         → the logic (Prisma queries)
└── dto/
    └── update-user.dto.ts  → validation shape for PATCH
```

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

### PATCH — rectification (`updateData`)

`username`/`email` are `@unique` in the schema, so updating to a value already
taken makes Prisma throw `P2002`. We catch exactly that and turn it into a clean
**409 Conflict** (with the offending field name) instead of letting it become a
500:

```ts
catch (e) {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    throw new ConflictException(`Already in use: ${fields}`);
  }
  throw e;
}
```

The request body is validated by `UpdateUserDto` + the global `ValidationPipe`
(`whitelist: true` strips unknown fields, `forbidNonWhitelisted: true` 400s on
them). Both fields are `@IsOptional`, so a PATCH can carry just one.

### DELETE — anonymisation (`anonymize`)

The whole point, and the most careful method:

```ts
if (user.anonymized) return { status: 'already_anonymized', id }; // idempotent

await this.prisma.$transaction([
  this.prisma.user.update({
    where: { id },
    data: {
      username: `deleted_user_${id}`,  // stays unique thanks to the id
      email: null,
      passwordHash: null,
      anonymized: true,
    },
  }),
  this.prisma.refreshToken.deleteMany({ where: { userId: id } }), // kill sessions
]);
```

Things to notice:

- **It's a transaction.** We mutate the `User` *and* wipe their refresh tokens —
  both must succeed or neither does. A crash between the two would leave a
  "deleted" account with live sessions.
- **Idempotent.** A double-click or a retry on an already-anonymised user returns
  a status, not a 500.
- **`deleted_user_<id>`** keeps the `@unique` username constraint satisfied
  without a collision, because the id is unique.
- **Games survive.** `whiteId`/`blackId` are untouched, so opponents' stats stay
  correct — the anonymised player just shows under a neutral name.

### Schema support (no migration needed)

The schema was already built for this: `anonymized Boolean @default(false)`,
`email String?` and `passwordHash String?` are nullable, the `Game` FKs are
nullable, and `RefreshToken` has `onDelete: Cascade`. Nothing to migrate.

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

# 4) re-GET → username "deleted_user_<id>", email null, anonymized true,
#    and the user's games are STILL there

# 5) idempotence → re-DELETE → { "status": "already_anonymized", id }

# 6) no token → 401
curl -X DELETE http://localhost:3000/users/me
```

What to assert every run: the export **never** contains `passwordHash`; a bad id
is a 404 not a 500; an invalid body is a 400; and games survive a DELETE.

### e2e tests (planned)

`backend/test/gdpr.e2e-spec.ts` (supertest + jest are already set up). The cases
that matter:

1. `GET` returns data and never exposes `passwordHash`.
2. `PATCH` rejects a malformed email (400) and a duplicate (409).
3. `DELETE` sets `anonymized = true`, nulls the email, **keeps** the linked games.
4. `DELETE` on an already-anonymised user is idempotent (no 500).
5. `GET`/`DELETE` without a token → 401.

Case 3 is the best proof to the evaluator that anonymisation preserves game
integrity.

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

- **Privacy Policy / ToS pages** = a separate deliverable (front + content), not
  this module. This module makes them *enforceable*; `gdprConsentAt` is the link.
- **Front** — a "Export my data" / "Delete my account" UI hitting these three
  routes, with client-side validation mirroring the DTO. Separate, sync with the
  front team.
- **Stats / Game** — owned by mchemari. Anonymisation only guarantees a neutral
  name; don't touch the stats queries.
- **RefreshToken / JWT** — owned by jmagand. We delete tokens on anonymisation but
  don't issue or rotate them here.
