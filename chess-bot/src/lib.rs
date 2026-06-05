pub mod board;
pub mod engine;

// Ces imports sans `pub` restent accessibles à tous les sous-modules via crate::Board,
// crate::Color, crate::Coord — ne pas mettre de cfg guard sur ces lignes.
use crate::board::cell::Color;
#[allow(unused_imports)]
use crate::board::cell::Coord;
use board::Board;

#[cfg(all(test, target_arch = "wasm32"))]
wasm_bindgen_test::wasm_bindgen_test_configure!(run_in_browser);

#[cfg(target_arch = "wasm32")]
use board::fen::FenInfo;
#[cfg(target_arch = "wasm32")]
use engine::minimax::iterative_deepening;
#[cfg(target_arch = "wasm32")]
use engine::search_context::{SearchContext, SearchParams};
#[cfg(target_arch = "wasm32")]
use std::collections::HashMap;
#[cfg(target_arch = "wasm32")]
use wasm_bindgen::prelude::*;

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen]
pub struct ChessEngine {
    ctx: SearchContext,
    game_history: HashMap<u64, usize>,
}

// https://wasm-bindgen.github.io/wasm-bindgen/

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen]
impl ChessEngine {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        console_error_panic_hook::set_once();
        Self {
            ctx: SearchContext::new(),
            game_history: HashMap::new(),
        }
    }

    pub fn find_best_move(&mut self, fen: &str) -> String {
        let FenInfo {
            mut board,
            active_color,
            halfmove_clock,
            ..
        } = Board::board_from_fen(fen);
        let mut reached_depth = 0;
        let mut params = SearchParams::new(&mut self.ctx, &self.game_history, halfmove_clock);
        let best = iterative_deepening(
            &mut board,
            active_color,
            12, // max_depth : faire une globale ?
            &mut reached_depth,
            0.0, // pas de timeout : il faut revoir le budget temps
            &mut params,
        );
        best.map(|m| m.to_uci()).unwrap_or_default() //virer ce unwrap en gerant l'erreur
    }

    //apres chaque coup bot / humain, on veut call cette fonction pour garder les infos sur toute une game ou plus, a voir quand on decide de faire engine.reset()
    pub fn register_position(&mut self, fen: &str) {
        let FenInfo { board, .. } = Board::board_from_fen(fen);
        *self.game_history.entry(board.hash).or_insert(0) += 1;
    }

    //a appeler sur un engine.reset()
    pub fn new_game(&mut self) {
        self.ctx.reset_for_new_game();
        self.game_history.clear();
    }
}
