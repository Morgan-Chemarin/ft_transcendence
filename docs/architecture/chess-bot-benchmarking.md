# Chess Bot — Tests, Benchmarks & Profiling

Companion to [`chess-bot.md`](./chess-bot.md). That note explains *how the engine
works*; this one is the operational guide for **measuring** it: running the tests,
benchmarking node counts and NPS, profiling with flamegraphs, and a log of what
optimisations were tried and kept.

The golden rule for any engine change: **measure it.** A change that *looks*
smarter but searches more nodes is a regression. Lower nodes for the same depth =
better move ordering = more cutoffs = a stronger engine for a fixed time budget.

---

## 1. Running the tests

### Why it's not just `cargo test`

`.cargo/config.toml` forces `wasm32-unknown-unknown` as the build target, so a
plain native `cargo test` won't work without an explicit override. The chosen
path is `wasm-pack test --node`, which runs the tests in Node.js — simpler and
more stable in CI than headless Chrome, and enough here since the tests use no
browser APIs.

```bash
cd chess-bot
wasm-pack test --node                       # the normal run
wasm-pack test --node -- --include-ignored  # include the slow/ignored ones
cargo test --target x86_64-unknown-linux-gnu  # fast native loop while developing
```

Tests live in `src/board/tests.rs` and `src/engine/tests.rs`, using
`wasm-bindgen-test` (`#[wasm_bindgen_test]` instead of `#[test]`). Very expensive
cases (e.g. `perft` at high depth) are marked `#[ignore]` so they don't blow up
CI but can still be run manually.

### What's covered

| File | What it checks |
|---|---|
| `board/tests.rs` | apply/undo moves, king exposure (rook/bishop/knight/pawn), move generation (20 initial moves, stalemate), castling legality & rights, pawn rules, FEN parsing, check-blocking. |
| `engine/tests.rs` | perft depth 1–4 (20 / 400 / 8 902 / 197 281 nodes), material eval, move selection (grab an undefended piece, avoid bad trades, stalemate contempt, mate score). |

### Worth adding

- **UCI format guard** — `find_best_move` returns `unwrap_or_default()`, which
  silently yields `""` on failure. Assert the output matches
  `[a-h][1-8][a-h][1-8][qrbn]?` to catch a silent regression.
- **`new_game` clears repetition history** — register a position twice,
  `new_game()`, register once more → count back to 1.
- **Threefold repetition** — register the same FEN three times, verify the engine
  scores it as a draw rather than playing on.
- **perft depth 5** as `#[ignore]` (4 865 609 nodes) — too slow for CI, gold for
  validating any move-generation refactor.

---

## 2. Benchmarks (NPS)

Benchmarks run on the **native** target (`x86_64-unknown-linux-gnu`) to measure
the real CPU cost of the algorithm, independent of the WASM runtime. The headline
metric is **nodes per second (NPS)** — hardware-relative but directly comparable
before/after a change on the same machine.

`src/engine/bench.rs` (gated behind `#[cfg(test)]`) times `find_best_move` on a
few representative positions (quiet `start`, a `middlegame`, an `endgame`) and a
`perft` sweep. Run it via the Makefile:

```bash
make bench-minimax
make bench-minimax BENCH_MAX_DEPTH=8      # override search depth (default 12)
make bench-minimax BENCH_PERFT_DEPTH=4    # override perft depth (default 5)
```

Sample output:

```
[bench] start        depth5 :  87ms | 412k nodes | 4735632 nps
[bench] middlegame   depth5 : 134ms | 891k nodes | 6649253 nps
[bench] perft d3     :   2ms |   8902 nodes | 4451000 nps
[bench] perft d4     :  31ms | 197281 nodes | 6363903 nps
```

### Comparing two branches (before / after an optimisation)

`chess-bot/scripts/bench_compare.sh` stashes your work, runs the bench on a
reference branch, then on your current branch, and prints them side by side:

```bash
./scripts/bench_compare.sh dev-back
```

```
=== dev-back  →  feat/bitboards ===
[bench] start    depth5 : 87ms | 4.7M nps     [bench] start    depth5 : 9ms  | 45.8M nps
[bench] perft d4 : 31ms | 6.3M nps            [bench] perft d4 : 3ms  | 65.7M nps
```

### Metrics to watch

| Metric | Meaning | Goal |
|---|---|---|
| nodes | total nodes searched | lower |
| q-nodes | nodes in quiescence search | lower |
| NPS | nodes per second | higher (raw engine speed) |
| EBF | effective branching factor | lower (ideal Alpha-Beta ≈ 1.41) |
| cut% | cutoffs / nodes | higher (>30% is healthy) |

---

## 3. Flamegraphs — finding the hotspot

### What it is

A flamegraph is an SVG of where CPU time actually goes. The profiler samples the
call stack ~1000×/second and stacks the samples into blocks:

- **X axis** is *not* time — a block's **width** = share of total CPU spent in
  that function (itself + everything it calls).
- **Y axis** is stack depth — higher = closer to the code doing real work.

What you hunt for: **wide blocks near the top** — leaves that burn CPU without
delegating.

### Why it matters for an engine

A chess engine spends its life in one tight loop: generate moves, evaluate, sort,
recurse. Without measurement you optimise blind, and the classic traps are real:

- tuning the evaluator while `generate_moves` is 70% of the CPU → ~zero gain;
- polishing move ordering while `is_king_exposed` is called millions of times for
  nothing;
- adding LMR/null-move while the true cost is copying `Board` by value per node.

The flamegraph shows the real proportions over a full search (depth 7–8 on
kiwipete = millions of nodes), and lets you check that an optimisation actually
*moved* the hotspot rather than just exposing the next one.

### Generating & reading it

```bash
make flamegraph                                  # opens chess-bot/flamegraph.svg
make flamegraph FLAMEGRAPH_DEPTH=8 FLAMEGRAPH_SECS=30
make flamegraph BROWSER=firefox
```

(Profile for ≥10s — fewer samples make the proportions meaningless.) Click a
block to zoom, "Reset Zoom" to go back, hover for the exact %.

Functions to keep an eye on in this engine:

| Function | Alert threshold | Likely fix |
|---|---|---|
| `move_gen::generate_moves` + `push_if_legal` | >50% | bitboards, magic numbers |
| `is_king_exposed` + `pin_detection` | >20% | incremental legality checks |
| `move_ordering::move_order_score` + `sort_unstable` | >15% | precomputed scores, MVV-LVA |
| `evaluator::evaluate` | >10% | simplify or cache the eval |
| `__memmove` / `memcpy` visible | — | pass `Board` by reference, not value |

---

## 4. Optimisation log — what was tried

A short record so we don't re-litigate the same experiments. The workflow:
implement in `engine/`, `make bench-save`, `make bench-compare`, promote with
`make baseline` if it helps, revert and write down why if it doesn't.

### Kept

- **MVV-LVA ordering in quiescence search** — qsearch generates a lot of nodes;
  trying the best captures first (victim×10 − attacker) causes more beta cutoffs,
  pruning whole branches. Clear win on both test positions.
- **Partial sort ("pick-best") in the main search** — instead of fully sorting
  the move list (`O(n log n)`), do one `O(n)` scan for the best move, try it,
  repeat. Alpha-Beta often cuts after move 1–2, so a full sort pays to order
  moves that are never tried. Win, especially at depth.

### Removed

- **Static Exchange Evaluation (SEE)** in move ordering — the idea was to push
  losing captures (SEE < 0) below quiet moves and skip them in qsearch. It showed
  a large regression (+100% nodes on kiwipete). Either the implementation was
  incomplete, or the gain only shows up with the TT warmed across a real game.
  Shelved, not condemned — worth retrying once the rest is stable.
