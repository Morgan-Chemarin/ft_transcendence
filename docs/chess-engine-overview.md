# Chess Engine — Overview

---

## 1. What the bot is

The chess engine is a Rust library compiled to **WebAssembly** (WASM).  
It lives in `chess-bot/`, is built with `wasm-pack`, and exposes a small API
via `#[wasm_bindgen]` that JavaScript can call as if it were a regular module.

The only entry point that matters from the frontend side:

```rust
// chess-bot/src/lib.rs
pub struct ChessEngine { ... }

impl ChessEngine {
    pub fn new() -> ChessEngine
    pub fn find_best_move(fen: &str) -> String   // returns UCI move, e.g. "e2e4"
    pub fn register_position(fen: &str)          // call after every half-move
    pub fn new_game()                            // reset for a new game
}
```

All board logic, move generation, and search stay on the Rust side. The WASM
boundary only ever crosses **strings**: FEN in, UCI move string out.

> FEN (Forsyth–Edwards Notation) encodes a full chess position in one string.  
> UCI move notation encodes a single move as `<from><to>` (+ promotion piece).

---

## 2. How the bot thinks — Minimax & Alpha-Beta

### The game tree

The engine explores a **game tree**: the current position is the root node,
each legal move is a branch, and the leaf nodes are positions evaluated by a
static function (no further search). The depth of the tree is the "search
depth" — depth 6 means looking 6 half-moves (plies) ahead.

### Minimax

At each node, the side to move picks the branch that maximises its own score.
The opponent, one level below, picks the branch that minimises the first
player's score. This back-and-forth gives the algorithm its name.

```
      root (White to move — MAXIMIZE)
      /        \
  move A      move B
  (Black MIN) (Black MIN)
  /    \      /    \
 +2    -3   +5    +1
```

White picks `move B` (best outcome after Black plays optimally: +1 > −3).

### Alpha-Beta pruning

Exploring every leaf is exponential in depth. Alpha-Beta prunes branches that
can never affect the result:

- `α` = best score White has found so far (lower bound)
- `β` = best score Black has found so far (upper bound, from White's POV)
- If at any point `α ≥ β`, the current subtree is irrelevant and is abandoned.

Good move ordering makes pruning much more effective (see below).

### Iterative deepening

The engine doesn't search directly to depth N. Instead it searches
depth 1, then 2, then 3 … up to `max_depth` (currently 12). Each iteration
uses the results of the previous one to order moves better, making the next
iteration faster despite the repeated work.

This also acts as a natural time limit: the last fully completed iteration
always gives a valid best move, even if the next one is aborted mid-way.

### Static evaluation

When the search reaches a leaf, the position is scored by `evaluator.rs`:

| Component | What it measures |
|-----------|-----------------|
| **Material** | Sum of piece values (Pawn=100, Knight=320, Bishop=330, Rook=500, Queen=900) |
| **Piece-Square Tables (PST)** | Bonus/penalty per piece per square (centralisation, development) |
| **King safety** | Pawn shield bonus (+10/pawn), adjacent enemy pieces penalty (−20) |
| **Endgame mop-up** | Corner pressure, king distance, cutting bonuses (K+R/Q vs K) |

The king has two PST tables — one for the midgame (stay safe in corner) and
one for the endgame (centralise). The engine blends between them based on
`game_phase` (ratio of non-pawn material remaining).

### Optimisations in the codebase

All of these are active in `engine/minimax.rs`:

| Optimisation | Effect |
|---|---|
| **Transposition Table (TT)** | Cache evaluated positions by Zobrist hash; avoid re-searching identical positions reached via different move orders |
| **Move ordering** | TT best move → killers → MVV-LVA captures → history heuristic; good order → more pruning |
| **Null move pruning** | Skip the side to move's turn at depth ≥3; if the position is still losing after giving a free move, prune (detects zugzwang avoidance) |
| **Principal Variation Search (PVS)** | First candidate gets a full window; remaining moves get a narrow scout first and only re-searched if promising |
| **Late Move Reductions (LMR)** | Reduce depth by 1–2 for late quiet moves (unlikely to be best) |
| **Quiescence search** | After main depth exhausted, keep searching captures until the position is "quiet" — avoids horizon effect |
| **Check extensions** | Extend depth by +1 when the move gives check, ensuring checks are resolved |
| **Futility pruning** | Skip quiet moves at depth 1 when material + worst-case gain can't reach α |
| **Aspiration windows** | Start iterative deepening with a narrow α/β window around the previous score; widen only if the score falls outside |
| **Draw detection** | Return 0 for threefold repetition (via `game_history` hash map) and 50-move rule (from FEN halfmove clock) |

For pseudocode, detailed constants, and Rust-specific notes, see
[`intro_rust_wasm_minimax.md`](./intro_rust_wasm_minimax.md).

---

## 3. Integration with React & Babylon

### Architecture

```
User clicks a piece (Babylon 3D scene)
  └─ window CustomEvent fired by chessScene.ts
       └─ React handler in App.tsx
            └─ worker.postMessage({ type: "move", fen: "<current FEN>" })
                 └─ chess.worker.ts  [runs in a Web Worker — off the main thread]
                      └─ ChessEngine.find_best_move(fen)   ← WASM call
                           └─ Rust: parse FEN
                                    → iterative_deepening(max_depth=12)
                                      → minimax with α-β + all optimisations
                                    → return UCI move string (e.g. "d7d5")
                      └─ self.postMessage({ move: "d7d5" })
                 └─ App.tsx onmessage handler → apply move → update game state
```

### Why a Web Worker?

Minimax at depth 12 can take seconds on mid-range hardware. Running it on the
main thread would block the browser's render loop and freeze the Babylon.js 3D
scene entirely. The Web Worker runs in a separate OS thread, keeping the UI
responsive while the engine thinks.

See [`webworker.md`](./webworker.md) for the full Worker communication model.

### State that persists across moves

`ChessEngine` is instantiated once per game session inside the worker. Between
moves, it keeps:

- **Transposition table** — positions analysed earlier are still cached; the
  opening moves of the game are already well explored by move 5.
- **Killer moves** — quiet moves that caused cutoffs at a given depth are
  remembered and tried first next time.
- **History heuristic** — a 64×64 table counting how often each (from, to)
  pair caused a cutoff, used to rank quiet moves.

`new_game()` clears killers and history, and *increments the TT generation
counter* (making old entries stale) rather than wiping the table. This way the
TT still benefits future games.

### Position registration

`register_position(fen)` must be called after **every** half-move (both human
and bot) to maintain the `game_history` hash map used for threefold-repetition
detection. Missing a call means the engine can unknowingly repeat a position.

---

## 4. Current limitations

- **GUI code not yet stripped** — the bot was originally written with an
  `egui/eframe` desktop GUI. Those code paths and dependencies (`chrono`,
  `serde`, `serde_json`) are still partially present in `Cargo.toml`.
- **Time management disabled** — `timeout` is passed as `0.0`; the search
  always runs to `max_depth=12`. On slow machines this can block the worker for
  several seconds.
- **Hardcoded FEN in App.tsx** — the click handler still posts a fixed test
  FEN instead of the actual live game state.
- **`register_position` not called from frontend** — repetition detection is
  wired up on the Rust side but the JS side does not yet call it.

---

## 5. Next steps

### 5.1 Full wasm_bindgen adaptation

Goal: the crate compiles cleanly with `--target wasm32-unknown-unknown` and
carries no dead GUI code.

- Remove `egui`, `eframe`, `chrono`, `serde`, `serde_json` from `Cargo.toml`
- Delete or gate remaining non-WASM code paths behind `#[cfg(not(target_arch = "wasm32"))]`
- Verify no `std::thread` or `std::time::SystemTime` usage (not available in WASM)
- Wire the real game FEN into `postMessage` on every player move
- Call `register_position(fen)` after both human and bot moves
- Call `new_game()` from the "New Game" UI action

### 5.2 Bitboard representation

The current board is an 8×8 array of `Cell` enums. Replacing it with
**12 bitboards** (one `u64` per piece type × color) would make move generation
substantially faster:

- Each bit in the `u64` represents one square; bitwise operations (shifts,
  AND/OR masks, pre-computed "magic" tables) replace inner loops
- Bulk queries — "which squares does a rook on e4 attack?" — collapse to a
  handful of CPU instructions instead of iterating up to 64 cells
- Expected gain: **5–10× more nodes/second** at the same search depth, which
  translates directly into stronger play for a fixed time budget

This is a significant rewrite of `board/` and `board/moves/` but is
self-contained: the `engine/` layer only sees the board through
`generate_moves`, `apply_move`, and `undo_move`, so the evaluation and search
code is unaffected.

---

## 6. Potential improvements

| Idea | What it adds | Effort |
|------|-------------|--------|
| **Static Exchange Evaluation (SEE)** | Replace MVV-LVA with a proper exchange sequence evaluator for capture ordering; stops wasting time on losing captures | Medium |
| **Passed pawn / pawn structure evaluation** | Detect passed, doubled, isolated pawns; greatly improves endgame pawn-race decisions | Medium |
| **Mobility evaluation** | Bonus proportional to number of legal moves; penalises cramped/trapped pieces in ways PST tables miss | Low |
| **Proper time management** | Read `wtime`/`btime` from the game clock and adapt `max_depth` / timeout automatically | Medium |
| **Opening book** | Skip the search entirely for the first ~10 moves by table-lookup; faster and plays mainline theory | Low |
| **Pondering** | Start thinking on the opponent's turn; cancel the worker search via `{ type: "stop" }` when they move | High |

---

## 7. Tests

### Existing coverage

| File | What's tested |
|---|---|
| `board/tests.rs` | Apply/undo moves, king exposure (rook/bishop/knight/pawn), move generation (initial 20 moves, stalemate), castling legality and rights, pawn rules, FEN parsing, check-blocking enforcement |
| `engine/tests.rs` | Perft depth 1–4 (20 / 400 / 8 902 / 197 281 nodes), material evaluation, move selection (capture undefended piece, avoid bad trades, stalemate contempt, mate score) |

Run with `cargo test` from `chess-bot/`.

### Tests worth adding

**1. UCI format guard** — `find_best_move` currently returns `unwrap_or_default()`, which silently returns `""` on failure. A test asserting the output matches `[a-h][1-8][a-h][1-8][qrbn]?` would catch a silent regression:

```rust
#[test]
fn find_best_move_returns_valid_uci() {
    let mut engine = ChessEngine::new();
    let mv = engine.find_best_move("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
    assert!(mv.len() >= 4 && mv.len() <= 5, "got: {mv}");
}
```

**2. `new_game` clears repetition history** — register a position twice, call `new_game`, register the same position once more: the count should be back to 1 (prior game's history gone).

**3. Threefold repetition detection** — register the same FEN 3 times via `register_position`, then verify the engine evaluates the position as a draw rather than playing for a win. Currently requires either exposing `game_history` in tests or checking through `find_best_move` score output (once score is returned alongside the move).

**4. Perft depth 5 as `#[ignore]`** — too slow for CI (4 865 609 nodes in debug mode) but valuable to run manually before any move-generation refactor:

```rust
#[test]
#[ignore]
fn perft_5() {
    // expected node count: 4_865_609
}
```

Run manually with `cargo test -- --ignored`.
