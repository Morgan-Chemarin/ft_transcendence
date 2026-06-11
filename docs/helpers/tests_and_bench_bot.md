# chess-bot — Tests, Benchmarks & Flamegraph

Guide pour faire tourner les tests en CI, mesurer les gains de performance et identifier les hotspots CPU avant d'optimiser.

---

## 1. Pré-requis : corriger `now_ms()` dans `minimax.rs`

**Fichier : `chess-bot/src/engine/minimax.rs` — lignes 19-24**

La fonction `now_ms()` appelle `web_sys::window()` sans garde `#[cfg]`. Elle compile en WASM mais pas en natif (web_sys est absent des dépendances hors WASM), ce qui empêche de lancer les benchmarks sur cible native.

Remplacer par :

```rust
#[cfg(target_arch = "wasm32")]
fn now_ms() -> f64 {
    web_sys::window()
        .and_then(|w| w.performance())
        .map(|p| p.now())
        .unwrap_or(0.0)
}

#[cfg(not(target_arch = "wasm32"))]
fn now_ms() -> f64 {
    use std::time::{SystemTime, UNIX_EPOCH};
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs_f64() * 1000.0)
        .unwrap_or(0.0)
}
```

---

## 2. Adapter les tests pour `wasm-pack test`

Le `.cargo/config.toml` force `wasm32-unknown-unknown` comme cible de build. `cargo test` natif ne fonctionnera pas sans override explicite. La solution retenue : `wasm-pack test --node`, qui fait tourner les tests dans Node.js (plus simple et plus stable en CI que Chrome headless, et suffisant car les tests n'utilisent aucune API browser).

### 2.1 Ajouter `wasm-bindgen-test` dans `Cargo.toml`

```toml
[dev-dependencies]
wasm-bindgen-test = "0.3"
```

### 2.2 Mettre à jour `src/board/tests.rs`

Ajouter en tête du module `#[cfg(test)]` :

```rust
use wasm_bindgen_test::*;
```

Remplacer chaque `#[test]` par `#[wasm_bindgen_test]`.

### 2.3 Mettre à jour `src/engine/tests.rs`

Même opération. En plus, marquer `perft_d4` comme ignoré en CI (197 281 nœuds, trop lent) :

```rust
#[wasm_bindgen_test]
#[ignore]
fn perft_d4() {
    // ...
}
```

`perft_d4` peut toujours être lancé manuellement :

```bash
wasm-pack test --headless --chrome -- --include-ignored
```

### 2.4 Lancer les tests en local

```bash
cd chess-bot
wasm-pack test --node
```

---

## 3. CI GitHub Actions

**Nouveau fichier : `.github/workflows/chess-bot-ci.yml`**

```yaml
name: chess-bot CI

on:
  push:
    branches: [main, 'feat/**']
    paths: ['chess-bot/**']
  pull_request:
    paths: ['chess-bot/**']

jobs:
  test:
    name: WASM Tests (Chrome headless)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Install Rust stable + wasm32 target
        uses: dtolnay/rust-toolchain@stable
        with:
          targets: wasm32-unknown-unknown

      - name: Cache cargo
        uses: actions/cache@v4
        with:
          path: |
            ~/.cargo/registry/index
            ~/.cargo/registry/cache
            ~/.cargo/git/db
            chess-bot/target
          key: ${{ runner.os }}-cargo-${{ hashFiles('chess-bot/Cargo.lock') }}
          restore-keys: ${{ runner.os }}-cargo-

      - name: Install wasm-pack
        run: curl https://rustwasm.github.io/wasm-pack/installer/init.sh -sSf | sh

      - name: Run tests
        working-directory: chess-bot
        run: wasm-pack test --node
```

Le CI se déclenche uniquement si des fichiers dans `chess-bot/` ont changé, ce qui évite de consommer des minutes GitHub Actions pour des modifications front ou infra.

---

## 4. Benchmarks (local, zéro dépendance)

Les benchmarks tournent sur **cible native** (`x86_64-unknown-linux-gnu`) pour mesurer le vrai coût CPU de l'algo, indépendamment du runtime WASM. La métrique principale est les **nodes/seconde (NPS)** : hardware-indépendante et directement comparable avant/après une optimisation.

### 4.1 Créer `src/engine/bench.rs`

```rust
#[cfg(test)]
mod bench_tests {
    use std::collections::HashMap;
    use std::time::Instant;

    use crate::Board;
    use crate::board::cell::Color::White;
    use crate::engine::minimax::find_best_move;
    use crate::engine::search_context::{SearchContext, SearchParams};
    use super::super::tests::perft; // réutilise la fn perft déjà définie

    const POSITIONS: &[(&str, &str)] = &[
        ("start",      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"),
        ("middlegame", "r1bqkb1r/pp2pppp/2np1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 6"),
        ("endgame",    "8/8/3k4/8/8/3K4/4R3/8 w - - 0 1"),
    ];

    #[test]
    fn bench_find_best_move() {
        for (label, fen) in POSITIONS {
            let fi = Board::board_from_fen(fen);
            let mut board = fi.board;
            let color = fi.active_color;
            board.sync_hash(color);

            let mut ctx = SearchContext::new();
            let history = HashMap::new();
            let mut params = SearchParams::new(&mut ctx, &history, 0);

            let start = Instant::now();
            find_best_move(&mut board, color, 5, i32::MIN, i32::MAX, &mut params);
            let ms = start.elapsed().as_millis().max(1);

            println!(
                "[bench] {label:12} depth5 : {ms:5}ms | {:6}k nodes | {} nps",
                ctx.stats.nodes / 1000,
                ctx.stats.nodes as u64 * 1000 / ms as u64
            );
        }
    }

    #[test]
    fn bench_perft() {
        for depth in [3u8, 4] {
            let mut board = Board::init_board();
            let start = Instant::now();
            let nodes = perft(&mut board, White, depth);
            let ms = start.elapsed().as_millis().max(1);
            println!(
                "[bench] perft d{depth}       : {ms:5}ms | {nodes:8} nodes | {} nps",
                nodes * 1000 / ms as u64
            );
        }
    }
}
```

Ajouter dans `src/engine/mod.rs` :

```rust
#[cfg(test)]
mod bench;
```

### 4.2 Lancer les benchmarks

```bash
make bench-minimax
```

Variables overridables :

```bash
make bench-minimax BENCH_MAX_DEPTH=8     # depth max (défaut 12)
make bench-minimax BENCH_PERFT_DEPTH=4   # depth perft (défaut 5)
```

Exemple de sortie :
```
[bench] start        depth5 :  87ms | 412k nodes | 4735632 nps
[bench] middlegame   depth5 : 134ms | 891k nodes | 6649253 nps
[bench] perft d3     :   2ms |   8902 nodes | 4451000 nps
[bench] perft d4     :  31ms | 197281 nodes | 6363903 nps
```

---

## 5. Comparer deux branches (avant / après optimisation)

### Manuel

```bash
# 1. Depuis la branche de référence (ex: dev-front) :
git checkout dev-front
cargo test bench_ --target x86_64-unknown-linux-gnu --release -- --nocapture \
  2>&1 | grep "\[bench\]" > /tmp/bench_before.txt

# 2. Depuis la branche d'opti :
git checkout feat/bitboards
cargo test bench_ --target x86_64-unknown-linux-gnu --release -- --nocapture \
  2>&1 | grep "\[bench\]" > /tmp/bench_after.txt

# 3. Comparer côte-à-côte :
paste /tmp/bench_before.txt /tmp/bench_after.txt | column -t
```

### Script `chess-bot/scripts/bench_compare.sh`

```bash
#!/usr/bin/env bash
# Usage: ./scripts/bench_compare.sh dev-front
set -e
REF_BRANCH=${1:-main}
CURRENT=$(git rev-parse --abbrev-ref HEAD)

echo "Baseline : $REF_BRANCH"
git stash -q
git checkout -q "$REF_BRANCH"
cargo test bench_ --target x86_64-unknown-linux-gnu --release -q -- --nocapture \
  2>&1 | grep "\[bench\]" > /tmp/bench_ref.txt

echo "Branche  : $CURRENT"
git checkout -q "$CURRENT"
git stash pop -q 2>/dev/null || true
cargo test bench_ --target x86_64-unknown-linux-gnu --release -q -- --nocapture \
  2>&1 | grep "\[bench\]" > /tmp/bench_new.txt

echo ""
echo "=== $REF_BRANCH  →  $CURRENT ==="
paste /tmp/bench_ref.txt /tmp/bench_new.txt | column -t
```

Rendre exécutable : `chmod +x chess-bot/scripts/bench_compare.sh`

Exemple de sortie après une implémentation bitboards :
```
=== dev-front  →  feat/bitboards ===
[bench] start      depth5 :  87ms | ... | 4.7M nps    [bench] start      depth5 :  9ms | ... | 45.8M nps
[bench] perft d4   :  31ms | ... | 6.3M nps            [bench] perft d4   :  3ms  | ... | 65.7M nps
```

---

## 6. Flamegraph — identifier les hotspots

### 6.1 C'est quoi un flamegraph ?

Un flamegraph est une visualisation SVG interactive de l'activité CPU d'un programme. À intervalles réguliers (1 000 fois par seconde), on prend un snapshot de la pile d'appels. Le SVG agrège tous ces snapshots sous forme de blocs empilés :

```
┌──────────────────────────────────────────────────────────────┐
│  push_if_legal         │ is_king_exposed │  (autre chose)    │  ← feuilles (haut)
├───────────────────────────────────────────┤                  │
│  generate_moves                           │  minimax (reste) │
├───────────────────────────────────────────────────────────────┤
│  minimax                                                      │
├───────────────────────────────────────────────────────────────┤
│  find_best_move                                               │
├───────────────────────────────────────────────────────────────┤
│  main                                                         │  ← entrée (bas)
└───────────────────────────────────────────────────────────────┘
  ←──────────────── largeur = % du temps CPU total ───────────→
```

**Axe X** — pas du temps chronologique. La largeur d'un bloc = % de temps CPU passé dans cette fonction (elle-même + tout ce qu'elle appelle).

**Axe Y** — profondeur de pile. Plus on monte, plus on est proche du code qui fait le vrai travail.

**Ce qu'on cherche** : les blocs larges vers le haut. Ce sont les feuilles coûteuses — elles consomment beaucoup de CPU sans déléguer.

### 6.2 Pourquoi c'est utile pour optimiser le minimax

Un moteur d'échecs passe l'essentiel de son temps dans une boucle très serrée : générer des coups, les évaluer, les trier, recommencer. Sans mesure, on optimise à l'aveugle. Les trois pièges classiques :

- **Optimiser l'évaluateur** alors que `generate_moves` représente 70% du CPU → gain quasi nul.
- **Tuner le move ordering** alors que `is_king_exposed` est appelé des millions de fois inutilement.
- **Implémenter null move pruning / LMR** alors que le vrai goulot est une copie de `Board` par valeur à chaque nœud.

Le flamegraph montre les proportions réelles sur une recherche complète (depth 7–8 sur kiwipete = plusieurs millions de nœuds). Il permet aussi de **vérifier qu'une optimisation a bien déplacé le hotspot** — et pas simplement fait émerger le suivant.

### 6.3 Générer le flamegraph

Depuis la **racine du projet** :

```bash
make flamegraph
```

Le SVG s'ouvre automatiquement dans le navigateur par défaut. Le fichier est aussi disponible à `chess-bot/flamegraph.svg`.

Variables overridables :

| Variable | Défaut | Rôle |
|---|---|---|
| `FLAMEGRAPH_DEPTH` | `7` | Profondeur de recherche minimax |
| `FLAMEGRAPH_SECS` | `20` | Durée de profiling en secondes |
| `BROWSER` | `xdg-open` | Navigateur pour ouvrir le SVG |

```bash
make flamegraph FLAMEGRAPH_DEPTH=8 FLAMEGRAPH_SECS=30
make flamegraph BROWSER=firefox
```

> **Durée minimale recommandée : 10s.** En dessous, le nombre d'échantillons est trop faible pour que les proportions soient significatives.

### 6.4 Lire le SVG

**Navigation :**
- **Clic sur un bloc** → zoom sur ce sous-arbre
- **Clic sur "Reset Zoom"** (haut gauche) → vue globale
- **Survol** → tooltip avec le nom complet et le pourcentage exact

**Motifs à reconnaître :**

| Ce qu'on voit | Ce que ça signifie |
|---|---|
| Bloc large **tout en haut** (feuille) | Hotspot pur — la fonction elle-même est lente |
| Bloc large au **milieu**, enfants étroits | Le coût vient du nombre d'appels, pas du coût unitaire |
| Un bloc large avec **un seul enfant aussi large** | Simple passthrough — le vrai coût est plus haut |
| Beaucoup de petits blocs fragmentés | Bon signe — pas de hotspot dominant |
| `__memmove` / `memcpy` larges | `Board` copié par valeur trop souvent |

**Fonctions à surveiller dans cet engine :**

| Fonction | Seuil d'alerte | Piste d'optimisation |
|---|---|---|
| `move_gen::generate_moves` + `push_if_legal` | >50% | Bitboards, magic numbers |
| `is_king_exposed` + `pin_detection` | >20% | Validation incrémentale |
| `move_ordering::move_order_score` + `sort_unstable` | >15% | Score précalculé, MVV-LVA |
| `minimax::quiescence_minimax` | ≈ minimax | Delta pruning plus agressif |
| `evaluator::evaluate` | >10% | Simplifier ou cacher l'eval |
| `__memmove` / `memcpy` | visible | Passer `Board` par référence |

---

## Résumé des commandes

| Action | Commande |
|---|---|
| Tests WASM en local | `wasm-pack test --node` |
| Tests natifs (dev rapide) | `cargo test --target x86_64-unknown-linux-gnu` |
| Tests lents (perft_d4 etc.) | `wasm-pack test --node -- --include-ignored` |
| Benchmarks NPS | `make bench-minimax` |
| Comparaison de branches | `./scripts/bench_compare.sh dev-front` |
| Flamegraph | `make flamegraph` |
