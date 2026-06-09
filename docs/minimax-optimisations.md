# Minimax optimisations

This note summarises what was tried, what was kept, and why.
It also documents the workflow so you can run your own experiments.

---

## Workflow

The goal is to measure whether a change actually makes the engine search fewer nodes (faster = better move ordering = more alpha-beta cutoffs).

**Tools available in the Makefile:**

```
make baseline       # save the current bench result as the reference
make bench-save     # run the bench and save a timestamped result
make bench-compare  # compare the latest saved result against the baseline
```

The compare script prints the delta for each metric: nodes, q-nodes, time, NPS, EBF, and cut%.  
Lower nodes = better. If the script shows a regression, revert.

**Typical loop:**

1. Implement a change in `chess-bot/src/engine/`.
2. `make bench-save` — run the bench.
3. `make bench-compare` — read the delta.
4. If positive: `make baseline` to promote it, then commit.
5. If negative: revert and document why it failed.

The two test positions used are `start` (quiet, depth 12) and `kiwipete` (tactical, depth 12).  
kiwipete is the harder one — it has lots of captures and is the real stress test for move ordering.

---

## What was kept

### A — MVV-LVA in quiescence search

**What it does:** In qsearch (the capture-only extension), moves are now ordered by MVV-LVA score before searching. MVV-LVA = victim value × 10 − attacker value. It puts the most promising captures first (e.g. pawn takes queen before queen takes pawn).

**Why it helps:** qsearch generates a lot of nodes. Trying the best captures first causes more beta cutoffs, so many branches are pruned without being searched at all.

**Why it was kept:** bench-compare showed a clear improvement on both positions.

---

### C — Partial sort (pick-best) in main search

**What it does:** Instead of sorting the full move list before searching (O(n log n)), the main search does a single O(n) scan to find the highest-scored move, tries it, then repeats for the next best. This is called "pick-best" or partial sort.

**Why it helps:** Alpha-beta often cuts after the first or second move. A full sort wastes time ordering moves that are never tried. Partial sort only pays for what is actually searched.

**Why it was kept:** bench-compare showed an improvement, especially on deeper searches where the branching factor makes the full sort expensive.

---

## What was removed — SEE (Static Exchange Evaluation)

**What it is:** SEE simulates the full sequence of exchanges on a square (e.g. pawn takes rook, queen recaptures, rook recaptures…) and returns the net material gain or loss. It correctly models that neither side is forced to continue a losing exchange.

**Why it was tried:** The idea was to use SEE in move ordering to distinguish good captures (SEE ≥ 0) from bad ones (SEE < 0), and move bad captures below quiet moves. In qsearch, SEE < 0 captures could be skipped entirely (delta pruning).

**Why it was removed:** bench-compare showed a large regression (+100% nodes on kiwipete). Either my implementation was not complete or imperfect, either it's too earlier or the gain would be visible with the TT actually running through a game.

---

## Key metrics to watch

| Metric | Meaning | Goal |
|--------|---------|------|
| nodes | Total nodes searched | Lower |
| q-nodes | Nodes in quiescence search | Lower |
| NPS | Nodes per second | Higher (engine speed) |
| EBF | Effective branching factor | Lower (ideal alpha-beta ≈ 1.41) |
| cut% | Cutoffs / nodes | Higher (>30% is good) |
