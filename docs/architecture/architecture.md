# Architecture ft_transcendence — Chess

> Diagrammes Mermaid — rendus sur GitHub, VS Code (extension Mermaid), ou mermaid.live

---

## 1. Architecture globale

```mermaid
graph TB
    subgraph Browser["🌐 Browser"]
        subgraph React["React App (Vite + Tailwind)"]
            UI["UI Components\n(menus, score, timer)"]
            GameCtx["Game Context\n(état local)"]
            SocketClient["Socket.io Client"]
            Worker["Web Worker"]
            subgraph Worker
                WASM["chess-bot\n(Rust/Minimax)"]
            end
        end
        subgraph Canvas["Canvas 3D"]
            Babylon["Babylon.js\n(rendu, animations)"]
        end
    end

    subgraph Server["🖥️ Backend (NestJS)"]
        Gateway["WebSocket Gateway\n(Socket.io)"]
        GameSvc["Game Service\n(validation coups, état)"]
        AuthSvc["Auth Service\n(JWT)"]
        REST["REST Controllers\n(HTTP)"]
        Prisma["Prisma ORM"]
    end

    subgraph DB["🗄️ Database (PostgreSQL)"]
        Users["User"]
        Games["Game\n(fen[] / moves[])"]
        Tokens["RefreshToken\nVerificationToken"]
        Social["Friendship\nMessage · Block"]
    end

    UI <--> GameCtx
    GameCtx <--> SocketClient
    GameCtx <--> Worker
    GameCtx --> Babylon
    SocketClient <-->|"WebSocket"| Gateway
    REST <-->|"HTTP/REST"| AuthSvc
    Gateway --> GameSvc
    GameSvc --> Prisma
    Prisma --> Users & Games & Tokens & Social
```

---

## 2. Flux d'un coup — Joueur humain (PvP)

```mermaid
sequenceDiagram
    actor Player
    participant Babylon as Babylon.js
    participant React as React (GameCtx)
    participant WS as Socket.io Client
    participant NestWS as NestJS Gateway
    participant GameSvc as Game Service
    participant DB as Prisma / DB

    Player->>Babylon: Click sur une pièce / case
    Babylon->>React: onMove(from, to)
    React->>WS: emit("move", { gameId, from, to, fen })
    WS->>NestWS: move event
    NestWS->>GameSvc: validateMove(gameId, move)
    GameSvc->>GameSvc: valider le coup\n(validateur TS maison, validation-moove/)
    alt Coup valide
        GameSvc->>DB: append fen[] / moves[]
        GameSvc-->>NestWS: { ok, newFen, nextTurn }
        NestWS-->>WS: broadcast("board_update", newFen)
        WS-->>React: update state
        React-->>Babylon: renderPosition(newFen)
    else Coup invalide
        NestWS-->>WS: emit("move_rejected", reason)
        WS-->>React: rollback UI
    end
```

---

## 3. Flux d'un coup — Bot IA (WASM Minimax)

```mermaid
sequenceDiagram
    participant NestWS as NestJS Gateway
    participant React as React (GameCtx)
    participant Worker as Web Worker
    participant WASM as chess-bot (Rust)

    NestWS-->>React: board_update(fen)\nc'est le tour du bot
    React->>Worker: postMessage({ fen, budgetMs, maxDepth })
    Note over Worker,WASM: Thread séparé,\nne bloque pas l'UI
    Worker->>WASM: find_best_move(fen, budgetMs, maxDepth)
    WASM-->>Worker: "e2e4" (coup UCI, string)
    Worker-->>React: onmessage({ move })
    React->>React: emit("move", { move, fen })
    Note over React: Même flux que joueur humain\n→ validé côté serveur
```

---

## 4. Modèle de données (Prisma)

> Référence complète et à jour : [`../Database/prisma-and-db.md`](../Database/prisma-and-db.md).
> Le schéma faisant foi est `backend/prisma/schema.prisma`. Ce diagramme en est une
> vue simplifiée (relations principales seulement).

```mermaid
erDiagram
    USER {
        int id PK
        string username
        string email
        string passwordHash "nullable (comptes OAuth Google)"
        string googleId "nullable"
        bool emailVerified
        string avatarUrl
        enum status "ONLINE|OFFLINE"
        enum activity "AVAILABLE|IN_QUEUE|IN_GAME"
    }
    GAME {
        int id PK
        int whiteId FK
        int blackId FK
        enum result "ONGOING|WHITE_WIN|BLACK_WIN|DRAW"
        stringarray fen "un FEN par demi-coup (replay complet)"
        stringarray moves "un coup UCI par demi-coup"
        enum status "ACTIVE|*_DISCONNECTED|ABANDONED|FINISHED"
    }
    REFRESHTOKEN {
        int id PK
        string tokenHash "on stocke le HASH, jamais le token"
        int userId FK
        datetime expiresAt
    }
    VERIFICATIONTOKEN {
        enum type "ACCOUNT_VALIDATION|PASSWORD_RESET"
        string tokenHash
        datetime expiresAt
        int userId FK
    }
    FRIENDSHIP {
        int friend1Id FK
        int friend2Id FK
        int requesterId FK
        string status "pending|accepted"
    }
    MESSAGE {
        int senderId FK
        int recipientId FK
        string content
        datetime readAt "null tant que non lu"
    }
    BLOCK {
        int blockerId FK
        int blockedId FK
    }

    USER ||--o{ GAME : "joue (blanc/noir)"
    USER ||--o{ REFRESHTOKEN : "possède"
    USER ||--o{ VERIFICATIONTOKEN : "possède"
    USER ||--o{ FRIENDSHIP : "ami"
    USER ||--o{ MESSAGE : "envoie/reçoit"
    USER ||--o{ BLOCK : "bloque"
```

> ⚠️ Il n'y a **pas de table `Move`** : l'historique d'une partie vit dans les
> tableaux Postgres `Game.fen[]` / `Game.moves[]`. Les parties **contre le bot ne
> sont pas persistées** (pas de joueur noir humain), d'où `blackId` non-nullable.

---

## 4bis. Choix techniques — le *pourquoi* (à savoir défendre en éval)

### PostgreSQL (la base de données)

- **Relationnel** : nos données sont fortement liées (un User a des Games, des
  RefreshTokens, des Friendships, des Messages…). Un modèle relationnel avec clés
  étrangères et contraintes `@unique` exprime ça naturellement et garantit
  l'intégrité côté DB (un doublon email est rejeté par la base, pas seulement par
  le code → **P2002**).
- **Contraintes & transactions ACID** : le multi-utilisateur simultané (exigence
  obligatoire du sujet) impose de ne pas corrompre l'état sous des actions
  concurrentes. Postgres nous donne des transactions atomiques (`$transaction`) et
  des contraintes d'unicité qui tiennent même en cas de course.
- **Types riches** : on utilise les **`enum`** natifs (GameResult, GameStatus,
  Status…) et les **tableaux** (`String[]` pour `fen`/`moves`) — deux features
  Postgres qui évitent des tables annexes.
- Pourquoi pas du NoSQL (Mongo…) ? Nos accès sont surtout des jointures et des
  contraintes d'intégrité, pas du document semi-structuré : le relationnel colle
  mieux au domaine.

### Prisma (l'ORM) — *module minor revendiqué*

- **Type-safety de bout en bout** : le schéma génère un client TypeScript typé.
  Les fautes de champ/typage sont attrapées à la compilation, pas à l'exécution —
  on n'écrit jamais de SQL brut sujet aux typos et aux injections.
- **Migrations versionnées** : `prisma migrate` génère des migrations SQL
  ordonnées et commitées → tout coéquipier obtient exactement le même schéma en
  lançant l'app, et la prod applique les migrations au démarrage
  (`migrate deploy`). Pas de « ça marche chez moi ».
- **Une seule source de vérité** : `schema.prisma` pilote à la fois la structure
  de la base **et** les types TS. Changer un champ = migration + types à jour d'un
  coup.
- **Driver adapter Postgres** (`@prisma/adapter-pg`) : la connexion est passée en
  code depuis `DATABASE_URL`, `PrismaService` (thin wrapper `@Global`) est injecté
  partout dans NestJS. Détails dans [`../Database/prisma-and-db.md`](../Database/prisma-and-db.md).

### Rust → WebAssembly (le bot d'échecs) — *module AI Opponent (major)*

- **Performance** : un moteur d'échecs explore des millions de nœuds par coup
  (minimax + alpha-beta). Rust compile en code natif rapide, sans garbage
  collector — indispensable pour chercher profond (depth ~12) dans un budget de
  quelques secondes.
- **WASM pour tourner dans le navigateur** : le bot est **100% côté client**. Rust
  compilé en WebAssembly s'exécute à vitesse quasi-native dans l'onglet, sans
  serveur de calcul dédié. Le contrat au bord JS↔Rust est volontairement minimal :
  **une FEN entre, un coup UCI sort** (seules des strings traversent la frontière).
- **Web Worker** : la recherche tourne dans un thread séparé pour ne pas geler
  l'UI (React + scène 3D Babylon) pendant que le bot réfléchit.
- **Sécurité / confiance** : même contre le bot, le **serveur reste l'autorité**
  sur la validité des coups. Le bot n'est qu'un générateur de coups que le client
  consulte — il ne peut pas écrire un résultat de partie.
- Détails algo (minimax, alpha-beta, TT/Zobrist, PVS, LMR, quiescence…) :
  [`chess-bot.md`](./chess-bot.md).

---

## 5. Communication Babylon ↔ WASM ↔ Serveur

```mermaid
graph LR
    subgraph MainThread["Main Thread (React)"]
        Bab["Babylon.js\n(rendu 3D)"]
        State["Game State\n(FEN courant)"]
        WS["Socket.io\n(↔ serveur)"]
    end

    subgraph WorkerThread["Web Worker Thread"]
        WASM["chess-bot\n(Rust Minimax)"]
    end

    Bab -->|"click event\n(from, to)"| State
    State -->|"postMessage(fen, budgetMs, maxDepth)"| WASM
    WASM -->|"onmessage(uci move)"| State
    State -->|"emit move"| WS
    WS -->|"board_update(newFen)"| State
    State -->|"renderFen()"| Bab
```

---

## Décisions d'architecture (tranchées)

| Question | Décision |
|---|---|
| Validation des coups | **Toujours côté serveur** (validateur TS maison, `backend/src/validation-moove/`), y compris en PvBot. Le serveur est l'autorité, le client ne fait qu'afficher. |
| Coup du bot | Le client calcule le coup via le WASM puis l'**envoie au serveur pour validation**, exactement comme un coup humain. |
| Timer | **Source de vérité côté serveur** (temps stockés sur `Game`, `turnStartedAt` + `whiteTimeMs`/`blackTimeMs`), tick diffusé via WebSocket. |
| Auth | JWT HTTP (access + refresh, refresh hashé en base), token passé au WebSocket à la connexion. |
| Persistance des parties vs bot | **Non persistées** (pas de joueur noir humain → `Game.blackId` non-nullable). |
