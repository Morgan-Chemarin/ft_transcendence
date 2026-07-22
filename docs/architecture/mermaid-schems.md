# Schémas Mermaid — ft_transcendence (Chess)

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
                WASM["chess-engine\n(Rust/Minimax)"]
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
    participant WASM as chess-engine (Rust)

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
        WASM["chess-engine\n(Rust Minimax)"]
    end

    Bab -->|"click event\n(from, to)"| State
    State -->|"postMessage(fen, budgetMs, maxDepth)"| WASM
    WASM -->|"onmessage(uci move)"| State
    State -->|"emit move"| WS
    WS -->|"board_update(newFen)"| State
    State -->|"renderFen()"| Bab
```
