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
use engine::search_context::{SearchContext, SearchParams, TT_SIZE};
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
        let start = js_sys::Date::now();
        let best = iterative_deepening(
            &mut board,
            active_color,
            12, // on start position it takes 12 secs for the first move with depth 14
            &mut reached_depth,
            0.0,
            &mut params,
        );
        let elapsed = js_sys::Date::now() - start;
        let uci = best.map(|m| m.to_uci()).unwrap_or_default();
        let mut log =
            format!("[ChessEngine] move={uci}  depth={reached_depth}  time={elapsed:.0}ms\n");
        {
            let results = &params.ctx.stats.depth_results;
            for i in 0..results.len() {
                let (d, score, _, nodes) = results[i];
                let delta = if i == 0 {
                    nodes
                } else {
                    nodes.saturating_sub(results[i - 1].3)
                };
                log.push_str(&format!(
                    "  d{d:02}  score={score:+6}  nodes={nodes:>10}  Δ{delta}\n"
                ));
            }
        } // results extracted — borrow of params ends here
        drop(params); // releases the &mut self.ctx so we can read self.ctx.tt below
        let tt_used = self.ctx.tt.iter().filter(|e| e.key != 0).count();
        let tt_pct = tt_used as f64 / TT_SIZE as f64 * 100.0;
        let entry_bytes = std::mem::size_of::<engine::ttentry::TtEntry>();
        let tt_total_mb = TT_SIZE as f64 * entry_bytes as f64 / (1024.0 * 1024.0);
        let tt_used_mb = tt_used as f64 * entry_bytes as f64 / (1024.0 * 1024.0);
        log.push_str(&format!(
            "\n  tt={tt_used}/{TT_SIZE} ({tt_pct:.1}%  {tt_used_mb:.1}/{tt_total_mb:.1}MB)\n"
        ));
        web_sys::console::log_1(&log.into());
        uci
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
