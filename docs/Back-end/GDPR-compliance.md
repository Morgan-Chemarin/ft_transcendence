# GDPR compliance module — implementation notes

This module covers the **GDPR Minor** requirement of the subject: users must be able to access, rectify and erase their personal data.

This note explains what exists today, how the code works (including TS/NestJS subtleties that are easy to miss), and how to test it manually until automated tests are written.

---

## 1. Current state

| Right | Endpoint | Status |
|---|---|---|
| Right to access (export my data) | `GET /users/:id/gdpr` | ✅ Implemented |
| Right to rectification (update my data) | `PATCH /users/:id/gdpr` | ❌ Not implemented (DTO ready, no route/method yet) |
| Right to erasure (delete/anonymize my data) | `DELETE /users/:id/gdpr` | ❌ Not implemented |

Only **export** works right now. The other two are planned — `UpdateUserDto` already exists for the future PATCH but nothing calls it yet.

**Known gap:** the user `id` is currently read from the URL (`:id`), not from a JWT. Anyone can export anyone's data by guessing an id. This is intentional for now — `jmagand`'s auth module isn't merged yet — but it must be swapped for "id from the authenticated request" before this is actually GDPR-safe. See the `// ID from JWT not URL` comment in the controller.

---

## 2. File layout

```
src/gdpr/
├── gdpr.module.ts          → wires controller + service into Nest
├── gdpr.controller.ts      → HTTP routes (currently only GET)
├── gdpr.service.ts         → business logic (Prisma queries)
└── dto/
    └── update-user.dto.ts  → validation shape for the future PATCH
```

---

## 3. Code walkthrough

### `gdpr.module.ts`

```ts
@Module({
  controllers: [GdprController],
  providers: [GdprService],
})
export class GdprModule {}
```

Standard Nest module: declares which controller(s) and provider(s) (services) belong together. **This module must also be imported in `src/app.module.ts`'s `imports: [...]` array** — otherwise Nest never registers its routes and you'll just get a 404 with no error anywhere, which is confusing to debug. (This was missing at first and had to be added.)

### `gdpr.controller.ts`

```ts
@Controller('users')
export class GdprController {
  constructor(private readonly gdpr: GdprService) {}

  @Get(':id/gdpr')
  export(@Param('id', ParseIntPipe) id: number) {
    return this.gdpr.exportData(id);
  }
}
```

Subtleties:
- `@Controller('users')` sets the route **prefix**, not the full path. Combined with `@Get(':id/gdpr')` the final route is `GET /users/:id/gdpr`.
- `constructor(private readonly gdpr: GdprService)` is TypeScript's **parameter property** shorthand: writing `private readonly` directly on a constructor argument both declares `this.gdpr` as a field *and* assigns it in one line. Nest also reads the parameter's type (`GdprService`) to know what to inject — this only works if `emitDecoratorMetadata` is on in `tsconfig.json` (it is, by Nest's default config).
- `@Param('id', ParseIntPipe)`: `ParseIntPipe` converts the URL string param to a `number` **and** throws a 400 automatically if it isn't a valid integer (e.g. `/users/abc/gdpr` → 400, not a crash).
- Returning a plain object/Promise from a controller method is enough in Nest — it serializes it to JSON automatically, no need to call `res.json()`.

### `gdpr.service.ts`

```ts
private async getUserOr404(id: number) {
  const user = await this.prisma.user.findUnique({ where: { id } });
  if (!user) throw new NotFoundException(`User ${id} not found`);
  return user;
}

async exportData(id: number) {
  await this.getUserOr404(id);
  const user = await this.prisma.user.findUnique({
    where: { id },
    include: { gamesAsWhite: true, gamesAsBlack: true },
  });

  const { passwordHash, ...safe } = user!;
  return { exportedAt: new Date().toISOString(), user: safe };
}
```

Subtleties / things that bit us already:
- `const { passwordHash, ...safe } = user!;` is destructuring used as a **deny-list filter**: it pulls `passwordHash` into its own variable (so it's excluded) and gathers everything else into `safe` via the rest spread. This is the pattern to reach for any time we must strip one or two known sensitive fields without hand-listing all the safe ones.
- The `!` (non-null assertion) after `user` tells TypeScript "trust me, this isn't null" — `findUnique` is typed to return `T | null`. It's only safe here **because** `getUserOr404` already threw above if the user didn't exist. If that guard call is ever removed or reordered, this line becomes a runtime crash (`Cannot destructure property of null`) instead of a clean 404. Don't move this assertion away from its guard.
- Calling `findUnique` twice (once in `getUserOr404`, once in `exportData`) is slightly wasteful — fine for now, but if this becomes a hot path it could be collapsed into a single query that includes the relations and checks for `null` directly.

### `dto/update-user.dto.ts`

```ts
export class UpdateUserDto {
  @IsOptional() @IsString() @Length(3, 20)
  @Matches(/^[a-zA-Z0-9_-]+$/, { message: '...' })
  username?: string;

  @IsOptional() @IsEmail()
  email?: string;
}
```

`class-validator` decorators describe constraints on the DTO; combined with Nest's global `ValidationPipe` (if enabled in `main.ts`) this validates `PATCH` request bodies automatically before they reach the controller. Not used yet since PATCH doesn't exist, but it's ready to be the body type for it.

---

## 4. How to test manually (no automated tests yet)

There are currently **no unit or e2e tests** for this module. Until they exist, this is the manual procedure:

```bash

# Create a test user (no users exist on a fresh db)
curl -s -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"testgdpr","email":"testgdpr@example.com","password":"Password123!"}'
# → note the returned "id"

# Test the export route (happy path)
curl -s http://localhost:3000/users/1/gdpr
# Expect: { "exportedAt": "...", "user": { ...no passwordHash field... } }

# Test the 404 path with a non-existent id
curl -s -w "\nHTTP %{http_code}\n" http://localhost:3000/users/999/gdpr
# Expect: {"message":"User 999 not found","error":"Not Found","statusCode":404}
```

What to check on each manual run:
- The response **never** contains `passwordHash`.
- `exportedAt` is a valid ISO timestamp.
- A non-existent id returns `404`, not a 500 (would indicate the `user!` non-null assertion blew up because the guard was bypassed).
- An invalid id like `/users/abc/gdpr` returns `400` (from `ParseIntPipe`), not a crash.

---

## 5. Next steps (when picking this back up)

- Implement `PATCH /users/:id/gdpr` using `UpdateUserDto` (rectification).
- Implement `DELETE /users/:id/gdpr` — likely an **anonymize** rather than a hard delete, since `User.anonymized: Boolean` already exists in the schema for this purpose (games shouldn't be deleted, just stripped of personal identifiers).
- Once `jmagand`'s auth module lands: stop trusting `:id` from the URL, pull the user id from the authenticated JWT instead (`@Req()` / a custom decorator), and remove the "ID from JWT not URL" TODO comment.
- Add real automated tests: a `gdpr.service.spec.ts` (mock `PrismaService`, assert the passwordHash is stripped and 404 is thrown) and a `gdpr.e2e-spec.ts` (supertest against a real test DB), following the pattern already used in `src/users/`.
