# Introduction : Rust, WebAssembly et Minimax

Cette note couvre les trois piliers techniques de l'intégration de l'engine d'échecs dans ft_transcendence : les bases de Rust pour lire le code, le setup WASM, et le fonctionnement de l'algorithme minimax.

---

## 1. Bases de Rust (pour lire le code)

L'objectif ici n'est pas d'apprendre à écrire du Rust, mais de comprendre ce qu'on lit dans les fichiers de l'engine.

### Variables et types primitifs

```rust
let depth: u8 = 6;       // immuable par défaut
let mut alpha: i32 = -1_000_000;  // mutable avec `mut`
let phase: f32 = 0.75;
```

Rust infère souvent le type — l'annotation est optionnelle si le compilateur peut le déduire. Les types numériques les plus courants dans ce projet : `i32` (scores, indices signés), `u8` (profondeur, coordonnées), `u64` (hash Zobrist), `f32/f64` (phase de jeu, timing).

---

### Enums avec données — le concept central

En Rust, un `enum` peut contenir des données. C'est différent des enums C/Java.

```rust
// cell.rs
pub enum Cell {
    Occupied(Piece, Color),
    Free,
}

pub enum Piece { Pawn, Rook, Knight, Bishop, Queen, King }
pub enum Color { Black, White }
```

Une case du plateau est soit `Free`, soit `Occupied` avec une pièce **et** une couleur. On lit la valeur avec `match` ou `if let` :

```rust
match board[(row, col)] {
    Cell::Occupied(piece, color) => { /* on a piece et color */ }
    Cell::Free => { /* case vide */ }
}

// forme plus concise quand on ne veut qu'un cas :
if let Cell::Occupied(Rook, color) = board[(r, c)] {
    // seulement si c'est une Tour
}
```

**`Option<T>`** est un enum standard de Rust — remplace `null` :

```rust
pub enum Option<T> { Some(T), None }

// Exemple : un coup peut ou non exister
let best_move: Option<Move> = None;
if let Some(m) = best_move { /* on a un coup */ }
best_move.unwrap_or_default()  // valeur par défaut si None
```

Dans le projet, `Option<Move>` est utilisé partout pour représenter le meilleur coup trouvé.

---

### Structs et `impl`

```rust
// cell.rs
pub struct Coord {
    pub col: u8,
    pub row: u8,
}

// board/mod.rs
pub struct Board {
    pub grid: [[Cell; 8]; 8],
    pub score: i32,
    pub hash: u64,
    pub white_king: Coord,
    // ...
}
```

Les méthodes sont définies dans un bloc `impl` séparé de la struct :

```rust
impl Cell {
    pub fn get_piece(&self) -> Option<&Piece> {
        match self {
            Cell::Occupied(piece, _) => Some(piece),
            Cell::Free => None,
        }
    }
    pub fn is_empty(&self) -> bool {
        matches!(self, Cell::Free)
    }
}
```

`&self` = référence immuable à l'instance. `&mut self` = référence mutable.

---

### Ownership et borrowing (juste ce qu'il faut)

Le système de propriété de Rust évite les race conditions et les use-after-free sans garbage collector. Pour lire le code, retenir trois règles :

- `&Board` — emprunt immuable, on peut lire mais pas modifier
- `&mut Board` — emprunt mutable, on peut modifier, **une seule référence mutable à la fois**
- Sans `&` — transfert de propriété (peu courant dans ce projet)

La signature de `minimax` :
```rust
pub fn minimax(board: &mut Board, depth: u8, ...) -> i32
```
`board` est passé mutable car on applique et défait les coups à l'intérieur (`apply_move` / `undo_move`).

Les **lifetimes** (`'a`) apparaissent dans `SearchParams<'a>` — elles garantissent que les références ne survivent pas à ce qu'elles pointent. Pas besoin d'en comprendre le détail pour lire le code.

---

### Traits et derive macros

```rust
#[derive(Copy, Clone, PartialEq, Debug)]
pub struct Move { ... }
```

`#[derive(...)]` génère automatiquement des implémentations :
- `Copy` : la valeur est copiée bitwise à chaque passage en paramètre (pas de `clone()` explicite). Critique pour `Move` qui est copié des millions de fois par seconde.
- `Clone` : copie explicite via `.clone()`.
- `PartialEq` : permet `==` entre deux valeurs.
- `Debug` : permet l'affichage avec `{:?}`.

---

### Compilation conditionnelle

```rust
// minimax.rs — deux implémentations de la même fonction selon la cible
#[cfg(target_arch = "wasm32")]
fn now_ms() -> f64 {
    web_sys::window().and_then(|w| w.performance()).map(|p| p.now()).unwrap_or(0.0)
}

#[cfg(not(target_arch = "wasm32"))]
fn now_ms() -> f64 {
    use std::time::{SystemTime, UNIX_EPOCH};
    SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs_f64() * 1000.0
}
```

`#[cfg(...)]` est une directive de compilation — le compilateur inclut l'un ou l'autre bloc selon la target. Dans ce projet, `wasm32` = browser, sinon = natif. Utilisé pour le timing et le générateur de nombres aléatoires.

---

## 2. WebAssembly — setup et intégration

### C'est quoi le WASM

WebAssembly est un format binaire portable exécutable dans le navigateur à vitesse quasi-native. Ce n'est pas du JavaScript — c'est un bytecode compilé depuis Rust (ou C++, Go…). Le browser le charge comme un module : il n'a pas accès direct au DOM, mais JS peut appeler ses fonctions et lui passer des données.

Dans ce projet, le WASM sert à un seul rôle : recevoir une position (en FEN) et retourner le meilleur coup calculé par l'engine Rust.

---

### Le FEN — le contrat entre JS et l'engine

Le FEN (Forsyth-Edwards Notation) est le format standard pour encoder l'état complet d'un échiquier en une string :

```
rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1
│                                              │ │    │  │ └─ numéro de coup
│                                              │ │    │  └─── compteur règle des 50 coups
│                                              │ │    └─────── case en passant possible
│                                              │ └──────────── droits de roque restants
│                                              └────────────── trait (b=noir, w=blanc)
└───────────────────────────────────────────────────────────── grille (8→1, / = nouvelle rangée, chiffre = cases vides)
```

Le WASM expose une seule fonction : reçoit un FEN, retourne un coup UCI (`"e2e4"`, `"e7e8q"` pour une promotion).

---

### Structure du projet `chess-wasm/`

```toml
# chess-wasm/Cargo.toml
[package]
name = "chess-wasm"
edition = "2024"

[lib]
crate-type = ["cdylib"]   # bibliothèque dynamique — requis pour compiler en .wasm

[dependencies]
wasm-bindgen = "0.2"      # le pont Rust <-> JS
```

```rust
// chess-wasm/src/lib.rs — état actuel (stub)
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn get_bot_move(fen: &str) -> String {
    // sera remplacé par l'appel à iterative_deepening de l'engine ChessGame
    format!("fen reçu : {fen}")
}
```

`#[wasm_bindgen]` sur une `pub fn` l'expose directement comme fonction JavaScript. Seuls les types simples traversent la frontière sans sérialisation : strings, ints, bools. Pas de structs directement.

---

### Ce que produit `wasm-pack build`

```
chess-wasm/pkg/
├── chess_wasm_bg.wasm      # le binaire WASM
├── chess_wasm.js           # glue JS générée automatiquement
└── chess_wasm.d.ts         # types TypeScript (optionnel)
```

La glue JS gère le chargement du `.wasm` et l'encodage/décodage des strings entre JS et Rust. Côté frontend, on importe simplement :

```js
import init, { get_bot_move } from './pkg/chess_wasm.js';

await init();  // charge et initialise le module WASM
const move = get_bot_move("rnbqkbnr/.../w KQkq - 0 1");
```

---

### Lien avec le Makefile / Docker

La compilation WASM est déclenchée par `wasm-pack build --target web` dans le répertoire `chess-wasm/`. Le Makefile du projet orchestre cette compilation avant de servir le frontend. Le binaire produit est statique — une fois compilé, il n'a pas besoin d'être recompilé à chaque démarrage.

---

## 3. L'algorithme Minimax

L'engine implémente un minimax alpha-beta avec un ensemble d'optimisations classiques. Cette section explique les cinq thèmes essentiels : la recherche, l'évaluation, l'élagage alpha-beta, l'ordonnancement des coups, et la table de transposition.

---

### Évaluation statique

Avant de comprendre la recherche, il faut comprendre ce qu'on cherche à maximiser.

La fonction `evaluate(board)` retourne un score en centipawns (pion = 100). Score positif = avantage Blanc, négatif = avantage Noir. Elle combine :

**Valeur matérielle** — maintenue incrémentalement dans `board.score` à chaque `apply_move` :
```
Pion = 100  |  Cavalier = 320  |  Fou = 330  |  Tour = 500  |  Dame = 900
```

**Piece-Square Tables (PST)** — chaque pièce a une table 8×8 de bonus de position. Un cavalier au centre vaut plus qu'un cavalier en bord de plateau. Le roi a deux tables : `KING_PST` (s'abriter en ouverture) et `KING_PST_EG` (être actif en finale). La transition est pondérée par la `game_phase` (ratio de matériel non-pion restant, 1.0 = ouverture → 0.0 = finale).

**King Safety** — +10 par pion bouclier devant le roi, -20 par pièce adverse adjacente. Pondéré par la phase : le bouclier ne compte qu'en milieu de partie.

**Mop-up Evaluation** — activée en finale quand un camp n'a plus que son roi et l'adversaire a Tour ou Dame. Récompense le roi adverse acculé dans un coin, les deux rois proches, et le roi adverse peu mobile. Accélère la conversion des finales gagnées.

> Rook & Bishop Cut Bonus : composante du mop-up. +40 si une Tour partage une rangée/colonne avec le roi adverse, +35 si un Fou partage une diagonale — encourage à couper les lignes de fuite avant de mater.

---

### Alpha-Beta — le cœur de la recherche

Le **minimax** pur explore un arbre de décision : Blanc maximise le score, Noir minimise. À chaque nœud on génère tous les coups, on joue chacun, on rappelle récursivement, on défait le coup.

**Alpha-Beta** ajoute deux bornes pour couper les branches inutiles :
- `alpha` = meilleur score que Blanc est sûr d'obtenir (pire cas pour Noir)
- `beta` = meilleur score que Noir est sûr d'obtenir (pire cas pour Blanc)

Dès que `alpha >= beta` dans un nœud, les autres coups de ce nœud ne peuvent plus changer le résultat : on coupe (`break`).

```
Blanc maximise → si on trouve un coup avec score > beta : coupure beta (Noir n'aurait pas laissé arriver ici)
Noir minimise  → si on trouve un coup avec score < alpha : coupure alpha (Blanc n'aurait pas laissé arriver ici)
```

L'efficacité de l'alpha-beta dépend entièrement de l'ordre dans lequel on explore les coups : si le meilleur coup est toujours exploré en premier, on coupe la majorité des branches.

**Principal Variation Search (PVS)** — le premier coup du nœud (supposé meilleur après ordonnancement) est exploré avec la fenêtre complète `[alpha, beta]`. Tous les suivants sont d'abord testés avec une fenêtre nulle `[alpha, alpha+1]`. Si le scout dépasse alpha, on relance à pleine fenêtre. Dans une liste bien ordonnée, ce re-search est rare.

---

### Recherche itérative et contrôle du temps

**Iterative Deepening** — on lance successivement des recherches à depth 1, 2, 3… jusqu'au timeout ou à la profondeur max. On a toujours un meilleur coup valide de la passe précédente, et le TT rempli par chaque passe guide l'ordonnancement de la suivante.

**Aspiration Windows** — à partir de depth 3, la recherche démarre avec une fenêtre `[prev_score - 50, prev_score + 50]` plutôt que `[MIN, MAX]`. Si le score en sort, on élargit le delta (×2) et on recommence. Permet plus de coupures quand le score est stable entre deux profondeurs.

---

### Optimisations de la recherche

**Null Move Pruning** — on joue un "coup nul" (passer son tour) et on lance une recherche à `depth - 3`. Si même sans jouer la position est perdante pour l'adversaire, on coupe. Désactivé sous échec et en endgame (risque de zugzwang si seuls des pions restent).

**Late Move Reductions (LMR)** — les coups explorés tardivement (i ≥ 3) sont cherchés à profondeur réduite : r=1 pour i ∈ [3,5], r=2 pour i ≥ 6. Si le scout revient > alpha, on relance à profondeur normale. Ne s'applique pas aux captures, promotions, coups donnant échec, ni aux killer moves.

**Futility Pruning** — à depth 1, si `board.score + QUEEN_VALUE < alpha` (pour Blanc), un coup calme ne peut pas remonter jusqu'à alpha même en gagnant théoriquement une Dame — on le saute.

**Check Extensions** — si un coup donne échec à depth 1, on ajoute +1 à la profondeur (`ext = 1`). Évite de s'arrêter au milieu d'une séquence d'échecs qui change l'évaluation.

**Quiescence Search** — quand depth atteint 0, on ne retourne pas le score statique immédiatement : on continue à explorer uniquement les captures jusqu'à une position calme. Évite l'effet d'horizon — s'arrêter sur une pièce en prise donne un score trompeur.

**Delta Pruning** — dans la quiescence search, si `stand_pat + valeur_capture + 200 < alpha`, le coup ne peut pas améliorer alpha — on le skip. La marge de 200 centipawns absorbe les bonus de position.

**Règles de nul** — retour 0 immédiat si la position a été vue ≥ 2 fois (`game_history`) ou si 100 demi-coups sans capture ni pion (`fifty_count`).

---

### Ordonnancement des coups (Move Ordering)

L'ordonnancement est ce qui rend l'alpha-beta efficace. Ordre de priorité dans le code :

| Priorité | Source | Score |
|---|---|---|
| 1 | TT move (meilleur coup de la TT) | 3 000 000 |
| 2 | Killer move 1 | 1 000 000 |
| 3 | Killer move 2 | 900 000 |
| 4 | Captures (MVV-LVA) | 200 000 + … |
| 5 | History heuristic | variable |

**MVV-LVA** — trie les captures : on maximise la valeur de la pièce capturée (victim), on pénalise la valeur de celle qui capture (attacker). PxQ > NxQ > BxQ. Score : `200_000 + capture_value * 10 - attacker_penalty`.

**Killer Move Heuristic** — quand un coup calme cause une coupure beta, il est mémorisé comme "killer" pour cette profondeur (2 slots). Au prochain nœud à la même profondeur, ces coups sont essayés en priorité — ils restent bons dans des positions similaires.

**History Heuristic** — chaque coup calme ayant causé une coupure incrémente `history[from][to] += depth²`. Sert à trier les coups qui ne sont ni TT move, ni killer, ni capture — favorise les coups efficaces dans la recherche en cours.

**TT Move Ordering** — le meilleur coup stocké dans la TT est essayé en tout premier. C'est la source d'ordonnancement la plus fiable, car il provient d'une recherche à profondeur égale ou supérieure sur la même position.

---

### Table de Transposition (TT) et Zobrist Hashing

La même position peut être atteinte par des séquences de coups différentes (transpositions). Sans mémoire, on recalculerait des positions identiques des milliers de fois.

**Zobrist Hashing** — à l'init, chaque combinaison (type de pièce × couleur × case) reçoit un nombre 64 bits pseudo-aléatoire (LCG avec seed fixe). Le hash du plateau = XOR de tous ces nombres. Lors d'un coup, on XOR uniquement les différences (pièce déplacée, capture éventuelle, droits de roque, en passant) — O(1) au lieu de recalculer de zéro.

**Transposition Table** — table pré-allouée de 2²⁰ entrées (~1M), indexée par `hash & (TT_SIZE - 1)`. Chaque entrée stocke :

```rust
pub struct TtEntry {
    pub key: u64,            // hash complet pour détecter les collisions
    pub score: i32,
    pub depth: u8,           // profondeur à laquelle ce score a été calculé
    pub generation: u8,      // invalide les entrées d'anciennes parties
    pub flag: TtFlag,        // Exact | LowerBound | UpperBound
    pub best_move: Option<Move>,
}
```

Le `flag` encode la fiabilité du score (conséquence de l'alpha-beta) :
- `Exact` — tous les coups ont été explorés, score fiable → retour direct
- `LowerBound` — coupure beta → le score réel est **au moins** cette valeur → on élève `alpha`
- `UpperBound` — aucun coup n'a dépassé alpha → le score réel est **au plus** cette valeur → on abaisse `beta`

La **normalization des scores de mat** : un mat en N coups est encodé comme `MATE_SCORE ± ply`. Quand on stocke dans la TT on ajoute `ply`, quand on relit on le soustrait — sinon un mat trouvé à profondeur 5 depuis un nœud différent donnerait un score de mat incorrect.

---

### Vue d'ensemble

```
iterative_deepening (depth 1 → max, timeout)
  └── aspiration_search (fenêtre réduite autour du score précédent)
        └── find_best_move (nœud racine)
              └── minimax (alpha-beta + PVS)
                    ├── TT lookup → early return si hit
                    ├── null move pruning
                    ├── move ordering (TT move / killers / MVV-LVA / history)
                    ├── pour chaque coup :
                    │     ├── futility pruning (depth 1)
                    │     ├── LMR (réduction profondeur)
                    │     ├── check extension (+1)
                    │     └── appel récursif minimax
                    └── quiescence_search (depth 0 → captures uniquement)
```

**Pin Detection** — utilisé par le générateur de coups, pas par le minimax directement. Ray-casting depuis le roi dans les 8 directions : si une pièce alliée se retrouve sur le même rayon qu'une Tour/Dame adverse (lignes) ou un Fou/Dame (diagonales), elle est épinglée et ne peut se déplacer hors de ce rayon. Garantit que seuls des coups légaux sont générés.
