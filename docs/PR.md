Note PR (à coller)

# Chess bot: streaming hint, time budget, difficulty levels + engine cleanup

## Summary
Reworks the WASM chess bot end-to-end: a cleaner engine with a compile-time
debug feature, a resumable stepwise search driven from a single Web Worker, a
live streaming hint, real move-time budgeting (with a corrected 10s cap), and
per-game difficulty selection (Easy / Medium / Hard).

## Engine cleanup & `debug-stats` feature (chess-bot/)
- New cargo feature `debug-stats` (default on). Production wasm builds with
  `--no-default-features` → the search hot path carries **no diagnostic
  bookkeeping** and the engine only returns the move; dev builds still emit the
  full per-depth report.
- Diagnostic counters are written through inline helpers gated by the feature;
  load-bearing counters (nodes, deadline, etc.) stay always-on.
- Search report moved out of the wasm boundary into the engine (removes the
  `drop(params)` borrow hack). Report now includes `nodes`, `nps`, `aborted`.
- Removed dead code (`nps`/`bot_time_thinking`/`format_time`).
- `frontend/Dockerfile`: dual wasm build via `WASM_CARGO_FLAGS` build arg
  (dev = default features, prod = `--no-default-features`, wired in the compose
  files).

## Resumable search + stepwise WASM ABI
- `iterative_deepening` refactored into a resumable state machine
  (`IterState` / `begin_iter` / `step_iter`) sharing one per-depth
  implementation with the one-shot path — no behavioural drift (bench node
  counts identical).
- New ABI: `begin_search` / `step` → `StepResult`; `find_best_move(fen,
  budget_ms, max_depth)` is now a budget/depth-parameterised one-shot wrapper.

## Single unified worker (frontend/src/webworker/)
- Collapsed the two Web Workery (768 → 384 MB)**
  and shares the transposition table between the bot move and the hint search.

## Streaming iterative-deepening hint
- Background prefetch on the pams to the UI and
  **overrides the shown hint live** (d1 → d2 → …).
- Cooperative cancellation viat is cancelled at a
  depth boundary **without teaeserved), no
  `terminate()`.
- Per-step time safety net so ck the bot move
  (bounded latency without a second worker / SharedArrayBuffer).
- "Live hint" toggle: auto-shock.

## Time management
- Move-time budget from a (cur hook; ready to wire
  real timers later.
- **Fixed a deadline overrun**t deep in the tree the
  search kept scanning sibling moves before unwinding (bot could run ~17s on a
  10s budget). Added an `abortmax / find_best_move /
  quiescence move loops → the ed natively: overrun
  ~0ms; bench iso preserved).

## Difficulty levels
- Selected at game launch (Eas the bot move as
  `maxDepth` + `budgetMs`:
  | Level  | max depth | max time |
  |--------|-----------|------
  | Easy   | 2         | —        |
  | Medium | 5         | 3 s
  | Hard   | 12        | 20 s     |
- Bot stops at whichever limit hits first. Hint stays independent (depth 12).

## Dev tooling
- Dev-only, timestamped workerproduction builds via
  `import.meta.env.DEV`).

## Validation
- Native + wasm compile clean; bench node counts identical to baseline
  (search path unchanged).
- Frontend typechecks (touchedes.

## Notes for reviewers
- Requires a wasm rebuild (`make dev-re`) since the ABI changed.
- True mid-step hint interruptfer + cross-origin
  isolation (COOP/COEP) — deferred (conflicts with OAuth popup + external fonts).
