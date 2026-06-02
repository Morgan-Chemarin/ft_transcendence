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
                WASM["chess-wasm\n(Rust/Minimax)"]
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
        Users["Users"]
        Games["Games"]
        Moves["Moves"]
    end

    UI <--> GameCtx
    GameCtx <--> SocketClient
    GameCtx <--> Worker
    GameCtx --> Babylon
    SocketClient <-->|"WebSocket"| Gateway
    REST <-->|"HTTP/REST"| AuthSvc
    Gateway --> GameSvc
    GameSvc --> Prisma
    Prisma --> Users & Games & Moves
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
    GameSvc->>GameSvc: vérifier règles échecs\n(lib externe ou logique interne)
    alt Coup valide
        GameSvc->>DB: saveMove(gameId, move, newFen)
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
    participant WASM as chess-wasm (Rust)

    NestWS-->>React: board_update(fen)\nc'est le tour du bot
    React->>Worker: postMessage({ fen, depth })
    Note over Worker,WASM: Thread séparé,\nne bloque pas l'UI
    Worker->>WASM: best_move(fen, depth)
    WASM-->>Worker: { from, to, score }
    Worker-->>React: onmessage({ from, to })
    React->>React: emit("move", { from, to, fen })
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
        string passwordHash
        datetime createdAt
    }
    GAME {
        int id PK
        int playerWhiteId FK
        int playerBlackId FK
        string status
        string currentFen
        datetime startedAt
        datetime endedAt
        string winner
    }
    MOVE {
        int id PK
        int gameId FK
        int playerId FK
        string from
        string to
        string fen
        int moveNumber
        datetime playedAt
    }

    USER ||--o{ GAME : "joue (blanc)"
    USER ||--o{ GAME : "joue (noir)"
    GAME ||--o{ MOVE : "contient"
    USER ||--o{ MOVE : "joue"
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
        WASM["chess-wasm\n(Rust Minimax)"]
    end

    Bab -->|"click event\n(from, to)"| State
    State -->|"postMessage(fen, depth)"| WASM
    WASM -->|"onmessage(bestMove)"| State
    State -->|"emit move"| WS
    WS -->|"board_update(newFen)"| State
    State -->|"renderFen()"| Bab
```

---

## Points ouverts à trancher

| Question | Options | Impact |
|---|---|---|
| Validation côté serveur | Lib TS (`chess.js`) ou re-parser le WASM | Détermine si le WASM tourne aussi côté NestJS |
| Vue du bot | Client décide du coup (WASM) → envoie au serveur | Serveur doit re-valider |
| Timer | Géré côté serveur (source de vérité) | Emit `tick` via WebSocket |
| Auth | JWT HTTP + token passé au WebSocket à la connexion | Jessy |
