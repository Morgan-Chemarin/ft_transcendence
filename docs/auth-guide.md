# Guide d'implémentation — Authentification

**Stack :** NestJS 11 · Prisma 7 · PostgreSQL · @nestjs/jwt · passport-jwt · bcrypt

---

## Vue d'ensemble

```
POST /auth/register   →  hash password  →  créer User  →  retourner { accessToken, refreshToken }
POST /auth/login      →  vérifier hash  →  retourner { accessToken, refreshToken }
POST /auth/refresh    →  valider RT     →  rotation    →  retourner { accessToken, refreshToken }
GET  /auth/me         →  JWT guard      →  retourner profil
```

- **Access token** : JWT signé, durée 15min, porté dans `Authorization: Bearer <token>`
- **Refresh token** : chaîne aléatoire opaque (48 bytes hex), durée 7j, stockée hashée en DB, rotation à chaque usage

---

## Séquencement (qui fait quoi d'abord)

```
oelleaum (DB / Prisma)                  teammate (NestJS)
────────────────────────────────────────────────────────────
[A] modifier schema.prisma              [1] installer les packages npm
[B] créer PrismaModule + PrismaService  [2] ajouter les vars env
[C] npx prisma migrate dev              [3] scaffolder les fichiers auth/
[D] npx prisma generate                 [4] coder AuthService / AuthController
[E] pusher la branche                   ← ATTEND [E] pour les tests d'intégration
```

Le teammate peut compiler dès que [D] est fait. Les tests DB réels nécessitent [E].

---

## Partie oelleaum — DB / Prisma

### 1. Modifier `backend/prisma/schema.prisma`

Ajouter `expiresAt` et `createdAt` au modèle `RefreshToken` :

```prisma
model RefreshToken {
  id        Int      @id @default(autoincrement())
  tokenHash String   @unique
  userId    Int
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  expiresAt DateTime
  createdAt DateTime @default(now())
}
```

`User` et `Game` restent inchangés.

### 2. Créer `backend/src/prisma/prisma.service.ts`

```typescript
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '../../generated/prisma/client.js';

@Injectable()
export class PrismaService extends PrismaClient
  implements OnModuleInit, OnModuleDestroy {

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
```

### 3. Créer `backend/src/prisma/prisma.module.ts`

```typescript
import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

`@Global()` : PrismaService sera injectable partout sans importer PrismaModule dans chaque module.

### 4. Enregistrer PrismaModule dans `backend/src/app.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],   // AuthModule sera ajouté par le teammate
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
```

### 5. Ajouter les vars d'env dans `.env` et `.env.example`

```bash
# .env (gitignored)
JWT_SECRET=remplace_par_une_chaine_aleatoire_de_32_chars_minimum
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
```

```bash
# .env.example (commité)
JWT_SECRET=XXXXXX
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
```

### 6. Migrer et régénérer le client

```bash
# Avec le container db actif (make dev) :
docker exec -it backend-dev npx prisma migrate dev --name add_refresh_token_expiry

# Ou depuis backend/ si NestJS tourne en dehors de Docker :
npx prisma migrate dev --name add_refresh_token_expiry

# Puis régénérer le client (les types expiresAt apparaissent dans generated/prisma/) :
npx prisma generate
```

> Si la migration échoue sur `expiresAt NOT NULL` : la table a des lignes existantes.
> Solution dev : `docker exec -it postgres-dev psql -U user -d transcendence -c 'TRUNCATE "RefreshToken";'`

---

## Partie teammate — NestJS Backend

### 1. Installer les packages

```bash
cd backend
npm install @nestjs/jwt @nestjs/passport passport passport-jwt bcrypt
npm install -D @types/passport-jwt @types/bcrypt
```

Vérifier aussi que `class-validator` et `class-transformer` sont présents (nécessaires pour les DTOs) :

```bash
ls node_modules/class-validator 2>/dev/null || npm install class-validator class-transformer
```

### 2. Arborescence à créer sous `backend/src/`

```
backend/src/
├── app.module.ts          ← ajouter AuthModule ici quand prêt
├── main.ts                ← ajouter ValidationPipe + guard JWT_SECRET
├── prisma/
│   ├── prisma.module.ts   (oelleaum livre)
│   └── prisma.service.ts  (oelleaum livre)
└── auth/
    ├── auth.module.ts
    ├── auth.controller.ts
    ├── auth.service.ts
    ├── dto/
    │   ├── register.dto.ts
    │   └── login.dto.ts
    ├── strategies/
    │   └── jwt.strategy.ts
    └── guards/
        └── jwt-auth.guard.ts
```

### 3. `backend/src/main.ts`

```typescript
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module.js';

async function bootstrap() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is required');
  }
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
```

### 4. `backend/src/auth/dto/register.dto.ts`

```typescript
import { IsString, IsEmail, MinLength, IsOptional } from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(3)
  username: string;

  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @MinLength(8)
  password: string;
}
```

### 5. `backend/src/auth/dto/login.dto.ts`

```typescript
import { IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsString()
  username: string;

  @IsString()
  @MinLength(8)
  password: string;
}
```

### 6. `backend/src/auth/strategies/jwt.strategy.ts`

```typescript
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service.js';

interface JwtPayload {
  sub: number;
  username: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET!,
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, username: true, email: true, anonymized: true },
    });
    if (!user || user.anonymized) throw new UnauthorizedException();
    return user; // devient req.user dans les controllers
  }
}
```

### 7. `backend/src/auth/guards/jwt-auth.guard.ts`

```typescript
import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
```

### 8. `backend/src/auth/auth.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';

@Module({
  imports: [
    PassportModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  // Pas besoin d'importer PrismaModule : il est @Global()
})
export class AuthModule {}
```

### 9. `backend/src/auth/auth.service.ts`

```typescript
import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import * as bcrypt from 'bcrypt';
import * as crypto from 'node:crypto';

const BCRYPT_ROUNDS = 12;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    try {
      const user = await this.prisma.user.create({
        data: { username: dto.username, email: dto.email, passwordHash },
        select: { id: true, username: true, email: true, createdAt: true },
      });
      return this.issueTokenPair(user.id, user.username);
    } catch (e: any) {
      if (e?.code === 'P2002') {
        throw new ConflictException('Username or email already taken');
      }
      throw e;
    }
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { username: dto.username },
    });
    if (!user || !user.passwordHash || user.anonymized) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');
    return this.issueTokenPair(user.id, user.username);
  }

  async refresh(incomingToken: string) {
    const tokenHash = this.hashToken(incomingToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
    if (!stored || stored.expiresAt < new Date() || stored.user.anonymized) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    await this.prisma.refreshToken.delete({ where: { id: stored.id } });
    return this.issueTokenPair(stored.user.id, stored.user.username);
  }

  async me(userId: number) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, username: true, email: true, createdAt: true },
    });
  }

  private async issueTokenPair(userId: number, username: string) {
    const payload = { sub: userId, username };
    const accessToken = this.jwt.sign(payload);
    const rawRefreshToken = crypto.randomBytes(48).toString('hex');
    const tokenHash = this.hashToken(rawRefreshToken);
    await this.prisma.refreshToken.create({
      data: {
        tokenHash,
        userId,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
    });
    return { accessToken, refreshToken: rawRefreshToken };
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
```

### 10. `backend/src/auth/auth.controller.ts`

```typescript
import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { Request } from 'express';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body('refreshToken') token: string) {
    return this.authService.refresh(token);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@Req() req: Request & { user: { id: number } }) {
    return this.authService.me(req.user.id);
  }
}
```

### 11. Brancher AuthModule dans `app.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
```

---

## Contrat d'interaction

### Ce qu'oelleaum livre

| Artefact | Chemin | Usage |
|---|---|---|
| `PrismaService` | `src/prisma/prisma.service.ts` | Injectable dans AuthService |
| `PrismaModule` | `src/prisma/prisma.module.ts` | `@Global()`, importé une fois dans AppModule |
| Types générés | `generated/prisma/index.js` | `User`, `RefreshToken` avec `expiresAt` |
| Migration | `prisma/migrations/…_add_refresh_token_expiry/` | Lance la colonne `expiresAt` en DB |

### Ce que le teammate importe

```typescript
// Dans auth.service.ts — injection directe, pas besoin d'importer PrismaModule
import { PrismaService } from '../prisma/prisma.service.js';
```

### Vars d'env partagées

| Variable | Propriétaire | Valeur exemple |
|---|---|---|
| `DATABASE_URL` | oelleaum (déjà en place) | `postgresql://user:password@db:5432/transcendence` |
| `JWT_SECRET` | les deux se mettent d'accord | (min 32 chars, aléatoire) |
| `JWT_ACCESS_EXPIRES_IN` | les deux | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | les deux | `7d` |

---

## Référence endpoints

| Méthode | Chemin | Guard | Body | Réponse |
|---|---|---|---|---|
| POST | `/auth/register` | aucun | `{ username, email?, password }` | `{ accessToken, refreshToken }` |
| POST | `/auth/login` | aucun | `{ username, password }` | `{ accessToken, refreshToken }` |
| POST | `/auth/refresh` | aucun | `{ refreshToken }` | `{ accessToken, refreshToken }` |
| GET | `/auth/me` | JwtAuthGuard | — | `{ id, username, email, createdAt }` |

---

## Tests curl

```bash
BASE=http://localhost:3000

# 1. Register
curl -s -X POST $BASE/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"alice","email":"alice@example.com","password":"secret123"}' | jq .

# 2. Login (capture les tokens)
TOKENS=$(curl -s -X POST $BASE/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"alice","password":"secret123"}')
ACCESS=$(echo $TOKENS | jq -r .accessToken)
REFRESH=$(echo $TOKENS | jq -r .refreshToken)

# 3. Profil (protégé)
curl -s $BASE/auth/me -H "Authorization: Bearer $ACCESS" | jq .

# 4. Refresh (rotation)
NEW=$(curl -s -X POST $BASE/auth/refresh \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"$REFRESH\"}")
echo $NEW | jq .

# L'ancien refresh token doit échouer en 401 :
curl -s -X POST $BASE/auth/refresh \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"$REFRESH\"}" | jq .

# 5. Erreurs attendues
# Username déjà pris → 409
curl -s -X POST $BASE/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"alice","password":"secret123"}' | jq .

# Mauvais mot de passe → 401
curl -s -X POST $BASE/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"alice","password":"wrong"}' | jq .

# Sans token → 401
curl -s $BASE/auth/me | jq .
```

---

## Gotchas

**1. Extensions `.js` obligatoires**
Le `tsconfig.json` utilise `"moduleResolution": "nodenext"`. Tous les imports locaux doivent finir en `.js` (même si le fichier source est `.ts`). Sans ça : `ERR_MODULE_NOT_FOUND` au runtime.

**2. `class-validator` non bundlé**
NestJS 11 ne l'inclut pas. Vérifier avec `ls node_modules/class-validator` et installer si absent.

**3. `JWT_SECRET` non défini**
Le guard dans `main.ts` lève une erreur au démarrage si la var manque. Sans ce guard, NestJS démarrerait avec `undefined` comme secret — les tokens seraient acceptés ou rejetés de façon imprévisible.

**4. `expiresAt NOT NULL` sans valeur par défaut**
Si des lignes existent dans `RefreshToken` avant la migration, PostgreSQL refusera. En dev : tronquer la table ou repartir d'un volume vide (`make dev-re`).

**5. Réutilisation pour les WebSockets (jmagand)**
Au moment de la connexion WS, injecter `JwtService` dans le gateway et appeler `jwtService.verify(token, { secret: process.env.JWT_SECRET })` pour valider le token passé en query param ou header. Le token n'est validé qu'une fois à la connexion, pas à chaque message.
