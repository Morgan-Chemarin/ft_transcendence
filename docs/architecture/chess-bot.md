# The Chess Bot — Algorithm, Rust & WASM

This is the one note to read if you want to understand how the AI opponent works,
end to end: the search algorithm that picks a move, how the Rust engine is built,
and how that engine ends up running inside the browser through WebAssembly and a
Web Worker.

For everything about *measuring* and *optimising* the engine (tests, benchmarks,
flamegraphs), see [`chess-bot-benchmarking.md`](./chess-bot-benchmarking.md).

---

## 1. The big picture

The bot is a **Rust chess engine** compiled to **WebAssembly**. It lives in
`chess-bot/` and exposes a tiny API through `#[wasm_bindgen]`. The frontend calls
it like a normal JS module, but the heavy thinking happens in compiled Rust
running off the main thread.

```
You click a piece (Babylon 3D scene)
  └─ React sends the move to the server for validation (ALWAYS, even vs the bot)
       └─ server replies with the new FEN
            └─ React posts that FEN to a Web Worker
                 └─ worker calls ChessEngine.find_best_move(fen)   ← WASM / Rust
                      └─ Rust searches the game tree, returns a UCI move ("d7d5")
                 └─ worker posts the move back
            └─ React applies it, Babylon animates it
```

Two things to keep in mind from the start:

- **The boundary between JS and Rust only ever carries strings.** A FEN string
  goes in, a UCI move string comes out. No structs cross over.
- **The bot is 100% client-side.** It is never trusted to write a result — the
  server is authoritative for PvP. The bot is just a move generator the client
  consults.

> **FEN** (Forsyth–Edwards Notation) encodes a whole position in one string.
> **UCI** move notation encodes a single move as `<from><to>` (+ promotion
> piece), e.g. `e2e4`, `e7e8q`.

---

## 2. How the bot thinks — the algorithm

### Minimax — the core idea

Everything the engine does is in service of one simple algorithm. Start with the
intuition, then the mechanics.

**The intuition.** To choose a move, you imagine playing it, then imagine your
opponent replying with *their* best move, then your best reply to that, and so
on. You assume the opponent always plays the move that's worst for you. The value
of a move is "how good the position is once both sides have played optimally for a
few moves". You pick the move with the best such value. That's minimax: **you
maximise, the opponent minimises, alternating at each level.**

**The mechanics.** The engine builds a **game tree**. The current position is the
root, every legal move is a branch, and we keep branching until we hit a depth
limit. The positions at the bottom (leaves) get a number from the *static
evaluation* (next section). Then those numbers "bubble up": at a level where
*you* move, each node takes the **max** of its children; at a level where the
*opponent* moves, each node takes the **min**. "Depth 6" = look 6 half-moves
(plies) ahead.

A worked 2-ply example — White to move at the root, so White MAXimises and Black
MINimises one level down. Leaf scores are from White's point of view (higher =
better for White):

```
                 root  (White to move → MAX)         → picks B (value 1)
               /                       \
          move A                       move B
        (Black → MIN = -3)          (Black → MIN = +1)
        /        \                  /        \
      -3         +2               +5         +1        ← leaves (static eval)
```

Black, minimising, would answer move A with the −3 line and move B with the +1
line. So from White's side A is worth −3 and B is worth +1. White maximises and
plays **B**. Notice the final value came from assuming *best play by both sides* —
that's the whole point.

In code, the recursion walks the tree on a single `Board`: it **applies** a move,
recurses one level deeper, then **undoes** it before trying the next move — so
there's only ever one board in memory, mutated and restored, never copied per
node.

### Static evaluation — what we're maximising

When the search reaches a leaf, `evaluate(board)` returns a score in centipawns
(pawn = 100, positive = good for White). It combines:

| Component | What it measures |
|---|---|
| **Material** | Pawn 100, Knight 320, Bishop 330, Rook 500, Queen 900. Kept incrementally in `board.score` on every move. |
| **Piece-Square Tables (PST)** | A per-piece 8×8 bonus table — a knight in the centre is worth more than one on the rim. The king has two tables (shelter in the opening, activity in the endgame) blended by `game_phase`. |
| **King safety** | +10 per shielding pawn, −20 per adjacent enemy piece, weighted by phase. |
| **Endgame mop-up** | Once one side is down to a bare king, reward driving it into a corner, keeping kings close, and cutting its escape lines (rook on the same rank/file, bishop on the same diagonal). Speeds up converting won endgames. |

### Alpha-Beta — pruning the tree

Pure minimax visits every leaf, which is exponential in depth — far too slow.
**Alpha-Beta** gives the *exact same answer* while skipping branches that can't
matter. It carries two running bounds down the tree:

- `α` = the best score the **maximising** side is already guaranteed somewhere
  else.
- `β` = the best score the **minimising** side is already guaranteed somewhere
  else.

As soon as `α ≥ β` at a node, the rest of that node is irrelevant and we stop
exploring it — a *cutoff*.

Concretely: suppose White (maximising) has already found a move worth **50**
elsewhere, so `α = 50`. Now it's exploring a Black (minimising) node, and Black
finds a reply worth **40**. Black will obviously take *at least* something ≤ 40
here — but White already has 50 available elsewhere and would never enter this
node. So there's no point checking Black's other replies: **cutoff**, move on.

Because Alpha-Beta only prunes once it has *something to compare against*, its
whole effectiveness depends on **finding good moves first**. Try the best move
early and α/β tighten fast, pruning most of the tree. Try moves in a bad order and
you prune almost nothing. That's why move ordering (below) is where most of the
engine's real strength lives.

### Move ordering — why the engine is fast

Alpha-Beta is only as good as its move ordering. The engine tries moves in this
priority:

| Priority | Source | Idea |
|---|---|---|
| 1 | **TT move** | The best move found last time we saw this position (most reliable). |
| 2–3 | **Killer moves** | Quiet moves that caused a cutoff at this depth before — likely good again. |
| 4 | **Captures (MVV-LVA)** | Most-Valuable-Victim / Least-Valuable-Attacker: PxQ before QxP. |
| 5 | **History heuristic** | Quiet moves that historically caused cutoffs, scored by `depth²`. |

### Iterative deepening & time control

The engine doesn't jump straight to depth N. It searches depth 1, then 2, then
3… up to `max_depth`. Each pass fills the transposition table, which makes the
next pass order moves better and run faster despite the repeated work. It also
gives a natural time budget: the last *completed* pass always holds a valid best
move, even if the next one is aborted mid-flight.

**Aspiration windows** sharpen this: from depth 3 on, the search starts with a
narrow window around the previous score (`[prev−50, prev+50]`) and only widens it
if the real score falls outside.

### The optimisations actually in the codebase

All active in `engine/minimax.rs`:

- **Transposition Table (TT) + Zobrist hashing** — the same position can be
  reached by different move orders. We hash the board (XOR of per-piece-per-
  square random numbers, updated incrementally in O(1) per move) and cache the
  result, keyed by hash. Each entry carries a `flag` (Exact / LowerBound /
  UpperBound) that says how much to trust the cached score given Alpha-Beta.

  **TT sizing.** At depth 12 the engine explores ~5 M nodes per move. With
  `TT_SIZE = 1 << 22` (4 194 304 slots) the table rarely fills before the
  mid-game; with a smaller size it saturates in 2–3 moves and starts evicting
  useful entries. Each slot is 24 bytes, so 4 M slots = **96 MB** total
  allocation at startup. (Measuring the fill rate per move is tracked in
  the `find_best_move` console log: `tt=N/4194304 (X% Y/96MB)`.)

  **CompactMove.** The TT only needs three pieces of information from a move for
  ordering purposes: `from` square, `to` square, and promotion piece. Storing the
  full `Move` struct (which carries board-state snapshots like `prev_hash`,
  `prev_score`, castle rights…) wasted ~60 bytes per slot. The `best_move` field
  in `TtEntry` is now a `Option<NonZeroU16>` — a 15-bit encoding
  (`from[0..5] | to[6..11] | promo[12..14]`) that fits in 2 bytes with niche
  optimisation. Compared to the full `Move` approach this shrinks each entry
  from ~72 to 24 bytes, triples cache density, and measured −14 % nodes/ms at
  depth 12 on the start position.
- **Principal Variation Search (PVS)** — search the first (best-ordered) move
  with a full window, scout the rest with a null window, re-search only if a
  scout beats α. In a well-ordered list, re-searches are rare.
- **Null Move Pruning** — let the side to move "pass" and search shallower; if
  the position is still winning for them after a free move, prune. Disabled in
  check and in pawn-only endgames (zugzwang risk).
- **Late Move Reductions (LMR)** — search late, quiet moves shallower; re-search
  at full depth only if one surprises us. Skipped for captures, promotions,
  checks and killers.
- **Quiescence search** — at depth 0, don't trust the static score blindly: keep
  searching *captures only* until the position is quiet. Avoids the horizon
  effect (stopping mid-trade gives a lying score).
- **Check extensions** — a move that gives check searches +1 deeper, so we don't
  cut off in the middle of a forcing sequence.
- **Futility / delta pruning** — skip quiet moves (or losing captures in
  qsearch) that provably can't lift α even in the best case.
- **Draw detection** — return 0 on threefold repetition (`game_history`) and the
  50-move rule (`fifty_count`).

### The whole search at a glance

```
iterative_deepening (depth 1 → max, time-bounded)
  └── aspiration_search (narrow window around the previous score)
        └── find_best_move (root node)
              └── minimax (alpha-beta + PVS)
                    ├── TT lookup → early return on hit
                    ├── null move pruning
                    ├── move ordering (TT / killers / MVV-LVA / history)
                    ├── for each move:
                    │     ├── futility pruning (depth 1)
                    │     ├── LMR (reduced depth)
                    │     ├── check extension (+1)
                    │     └── recurse into minimax
                    └── quiescence search (depth 0 → captures only)
```

---

## 3. Reading the Rust (you don't need to *write* it)

The goal here is to be able to *read* the engine, not to learn Rust from scratch.
A few patterns cover most of the code.

### Enums that carry data

Rust enums aren't just labels — a variant can hold values. This is the spine of
the board model:

```rust
pub enum Cell {
    Occupied(Piece, Color),   // a square holds a piece AND a colour
    Free,                     // …or nothing
}
```

You read them with `match` (handle every case) or `if let` (one case):

```rust
match board[(row, col)] {
    Cell::Occupied(piece, color) => { /* have both */ }
    Cell::Free => { /* empty */ }
}

if let Cell::Occupied(Rook, color) = board[(r, c)] { /* only rooks */ }
```

`Option<T>` is the same idea, standing in for `null`: it's either `Some(value)`
or `None`. `Option<Move>` is everywhere in the engine ("the best move so far,
which might not exist yet").

### Structs and `impl`

Data lives in a `struct`; methods live in a separate `impl` block:

```rust
pub struct Board {
    pub grid: [[Cell; 8]; 8],
    pub score: i32,
    pub hash: u64,
    // ...
}

impl Cell {
    pub fn is_empty(&self) -> bool { matches!(self, Cell::Free) }
}
```

`&self` = read-only borrow of the instance, `&mut self` = it can mutate.

### Borrowing — the one thing to internalise

- `&Board` — read-only borrow.
- `&mut Board` — mutable borrow; **only one at a time**.
- no `&` — ownership moves (rare here).

That's why `minimax` takes `board: &mut Board`: it applies a move, recurses, then
**undoes** it on the same board rather than copying it.

### `#[derive(...)]` and conditional compilation

`#[derive(Copy, Clone, PartialEq, Debug)]` auto-generates trait impls. `Copy`
matters for `Move`: it's copied bitwise millions of times per second, with no
`.clone()` calls.

`#[cfg(...)]` picks code at compile time per target. The engine uses it to have
two versions of timing/RNG — one for `wasm32` (browser), one for native:

```rust
#[cfg(target_arch = "wasm32")]
fn now_ms() -> f64 { /* web_sys::performance().now() */ }

#[cfg(not(target_arch = "wasm32"))]
fn now_ms() -> f64 { /* std::time::SystemTime */ }
```

This split is exactly what lets us run the same engine in the browser **and**
benchmark it natively (see the benchmarking note).

---

## 4. The WASM boundary

### What WebAssembly is, briefly

WASM is a portable binary format that runs in the browser at near-native speed.
It's not JavaScript — it's a bytecode the engine compiles to. It has no direct
DOM access; JS loads it as a module and calls its exported functions, passing
data across a narrow boundary.

### The engine's public API

```rust
// chess-bot/src/lib.rs
pub struct ChessEngine { ... }

impl ChessEngine {
    pub fn new() -> ChessEngine
    pub fn find_best_move(fen: &str) -> String   // returns a UCI move
    pub fn register_position(fen: &str)          // call after EVERY half-move
    pub fn new_game()                            // reset for a new game
}
```

`#[wasm_bindgen]` on a `pub fn` exposes it as a JS function. Only simple types
cross the boundary without serialisation — **strings, ints, bools**. No structs.
That's the whole reason the contract is "FEN in, UCI out".

### Building it

`wasm-pack build --target web` (run in `chess-bot/`, orchestrated by the
Makefile) produces:

```
pkg/
├── chess_bot_bg.wasm   # the binary
├── chess_bot.js        # generated JS glue (loads the wasm, encodes/decodes strings)
└── chess_bot.d.ts      # TS types
```

The binary is static — compiled once, not rebuilt on each start. On the frontend:

```js
import init, { ChessEngine } from "./wasm/chess_bot.js";
import wasmUrl from "./wasm/chess_bot_bg.wasm?url"; // ?url → Vite returns the URL, doesn't bundle it

await init(wasmUrl);     // load + initialise the module
const engine = new ChessEngine();
const move = engine.find_best_move("rnbqkbnr/.../w KQkq - 0 1");
```

### State that survives between moves

`ChessEngine` is created **once per game** inside the worker. Between moves it
keeps its transposition table (the opening is well-explored by move 5), its
killer moves and its history table — which is why later moves come back faster.

`new_game()` clears killers/history and *bumps the TT generation counter*
(marking old entries stale) instead of wiping the table, so future games still
benefit.

`register_position(fen)` **must** be called after every half-move (human *and*
bot) to feed the threefold-repetition history. Skip it and the engine can repeat
a position without realising.

---

## 5. The Web Worker

### Why a worker at all

A browser page runs JS on a single thread — UI included. A depth-12 search can
take seconds; on the main thread that would freeze the whole page, Babylon scene
and all. A **Web Worker** runs in its own thread, so the engine can think while
the UI stays responsive.

The trade-off: a worker can't touch the DOM. It communicates only by message
passing.

```
Main thread (UI)              Worker thread
┌─────────────────┐           ┌──────────────────────┐
│ React / Babylon │           │  chess.worker.ts     │
│                 │──postMsg─▶│  init WASM (once)    │
│                 │◀─postMsg──│  find_best_move(fen) │
└─────────────────┘           └──────────────────────┘
```

### The message API (from MDN)

| Call | Role |
|---|---|
| `new Worker(url, { type: "module" })` | create the worker once at startup. `type: "module"` is required for `import` to work inside it. |
| `worker.postMessage(data)` | main → worker (we send the FEN). |
| `self.onmessage = fn` | worker receives it (and calls the WASM). |
| `self.postMessage(data)` | worker → main (sends the move back). |
| `worker.onmessage = fn` | main receives the move. |
| `worker.terminate()` | kill the worker (handy when switching PvP ⇄ PvBot). |

Messages are **copied** via the structured-clone algorithm — strings are fine,
but you can't send functions or class instances. A FEN string is exactly the
right shape for this.

Errors inside a worker surface on the main thread, since the worker can't log to
the page console directly:

```ts
worker.onerror = (e: ErrorEvent) =>
  console.error("Worker error:", e.message, e.filename, e.lineno);
```

### The full move loop (vs bot)

```
Babylon click
  └─▶ React → HTTP POST /api/move  (server validates, ALWAYS)
        └─▶ response { fen }
              ├─ PvP : wait for the other player's move
              └─ PvBot : worker.postMessage({ fen })
                    └─▶ self.onmessage
                          ├─ await wasmReady (first call only)
                          ├─ engine.find_best_move(fen)   [Rust via WASM]
                          └─▶ self.postMessage({ move })
                                └─▶ worker.onmessage → React applies the move
```

---

## 6. Benchmarking workflow

The Makefile targets described in `chess-bot-benchmarking.md` (`bench-save`,
`bench-compare`, `baseline`) are not yet wired up. Run the workflow manually
from `chess-bot/`:

```bash
# 1. Save a baseline before any change
mkdir -p baseline bench-results
cargo test bench_find_best_move --profile bench-native \
  --target x86_64-unknown-linux-gnu -- --nocapture 2>/dev/null \
  | tee baseline/bench.txt

# 2. Implement changes, then capture the new result
cargo test bench_find_best_move --profile bench-native \
  --target x86_64-unknown-linux-gnu -- --nocapture 2>/dev/null \
  | tee bench-results/$(date +%s).txt

# 3. Compare (run from ft_transcendence/)
./chess-bot/scripts/bench_compare.sh
```

`bench_compare.sh` reads `chess-bot/baseline/bench.txt` and the most recent
file in `chess-bot/bench-results/` by default; pass explicit paths as
arguments to compare any two results. Gains and regressions above 5 % are
highlighted in green / red.

---

## 7. Current limitations & next steps

What's still rough today:

- **Dead GUI code** — the engine started life with an `egui`/`eframe` desktop
  GUI; some of those paths and deps (`chrono`, `serde`, `serde_json`) are still
  in `Cargo.toml` and should be stripped or gated behind
  `#[cfg(not(target_arch = "wasm32"))]`.
- **Time management disabled** — `timeout` is passed as `0.0`, so the search
  always runs to `max_depth`. On slow machines this can block the worker for
  seconds. Reading `wtime`/`btime` and adapting depth is the proper fix.
- **`register_position` not yet called from the frontend** — repetition
  detection is wired on the Rust side but the JS side doesn't call it yet.
- **Hardcoded test FEN** in the click handler instead of the live game state.

Bigger wins on the table:

- **Bitboards** — replace the `8×8 Cell` array with 12 `u64` bitboards. Move
  generation collapses to bitwise ops; expect **5–10× more nodes/second** at the
  same depth, i.e. stronger play for the same time. It's a contained rewrite of
  `board/` and `board/moves/` — the search and evaluation layers only see the
  board through `generate_moves` / `apply_move` / `undo_move`, so they're
  untouched. (This is the planned `ChessGame` refactor.)
- **Static Exchange Evaluation (SEE)**, **pawn-structure / passed-pawn eval**,
  **mobility eval**, an **opening book**, and **pondering** (thinking on the
  opponent's clock) are all classic next gains — see the benchmarking note for
  how to validate each one before keeping it.
