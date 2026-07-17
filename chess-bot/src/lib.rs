pub mod board;
pub mod engine;

use crate::board::cell::Color;
#[allow(unused_imports)]
use crate::board::cell::Coord;
use board::Board;

#[cfg(all(test, target_arch = "wasm32"))]
wasm_bindgen_test::wasm_bindgen_test_configure!(run_in_browser);

#[cfg(target_arch = "wasm32")]
use board::fen::FenInfo;
#[cfg(target_arch = "wasm32")]
use board::moves::move_gen::generate_moves;
#[cfg(target_arch = "wasm32")]
use board::moves::move_structs::MoveList;
#[cfg(target_arch = "wasm32")]
use engine::minimax::{IterState, begin_iter, find_move_weighted, step_iter};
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
    search: Option<IterState>,
}

// At each step of the ID, we collect the depth, score and uci move so we can stream it to babylon
#[cfg(target_arch = "wasm32")]
#[wasm_bindgen]
pub struct StepResult {
    pub depth: u8,
    pub score: i32,
    pub done: bool,
    uci: String,
}

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen]
impl StepResult {
    #[wasm_bindgen(getter)]
    pub fn uci(&self) -> String {
        self.uci.clone()
    }
}

#[cfg(target_arch = "wasm32")]
const TIMEOUT: f64 = 10000.0;

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen]
impl ChessEngine {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        console_error_panic_hook::set_once();
        Self {
            ctx: SearchContext::new(),
            game_history: HashMap::new(),
            search: None,
        }
    }

    // One-shot search used for the bot's own move. `budget_ms <= 0` falls back to
    // the default TIMEOUT (used when the game has no clock). Blocks until the move
    // is chosen and, in a debug build, logs the search report.
    pub fn find_best_move(&mut self, fen: &str, budget_ms: f64, max_depth: u8) -> String {
        let FenInfo {
            board,
            active_color,
            halfmove_clock,
            ..
        } = Board::board_from_fen(fen);
        let budget = if budget_ms > 0.0 { budget_ms } else { TIMEOUT };
        #[cfg(feature = "debug-stats")]
        let start = js_sys::Date::now();
        let mut params = SearchParams::new(&mut self.ctx, &self.game_history, halfmove_clock);
        let mut state = begin_iter(
            board,
            active_color,
            max_depth,
            budget,
            0.0,
            halfmove_clock,
            &mut params,
        );
        while !state.done {
            step_iter(&mut state, &mut params);
        }
        let uci = state.best_move.map(|m| m.to_uci()).unwrap_or_default();
        #[cfg(feature = "debug-stats")]
        {
            let elapsed = js_sys::Date::now() - start;
            let report = params
                .ctx
                .format_search_report(&uci, state.reached_depth, elapsed);
            web_sys::console::log_1(&report.into());
        }
        uci
    }

    pub fn find_best_move_weighted(
        &mut self,
        fen: &str,
        budget_ms: f64,
        max_depth: u8,
        temperature: f64,
        seed: u32,
    ) -> String {
        if temperature <= 0.0 {
            return self.find_best_move(fen, budget_ms, max_depth);
        }
        let FenInfo {
            board,
            active_color,
            halfmove_clock,
            ..
        } = Board::board_from_fen(fen);
        let budget = if budget_ms > 0.0 { budget_ms } else { TIMEOUT };
        let mut params = SearchParams::new(&mut self.ctx, &self.game_history, halfmove_clock);
        let mut state = begin_iter(
            board,
            active_color,
            max_depth,
            budget,
            0.0,
            halfmove_clock,
            &mut params,
        );
        while !state.done {
            step_iter(&mut state, &mut params);
        }
        let depth = state.reached_depth.max(1);
        let mut board = state.board;
        params.fifty_count = halfmove_clock;
        params.ctx.stats.deadline = 0.0;
        params.ctx.stats.aborted = false;
        find_move_weighted(&mut board, active_color, depth, temperature, seed, &mut params)
            .map(|m| m.to_uci())
            .unwrap_or_default()
    }

    pub fn random_move(&mut self, fen: &str, seed: u32) -> String {
        let FenInfo {
            mut board,
            active_color,
            ..
        } = Board::board_from_fen(fen);
        let mut move_list = MoveList::new();
        generate_moves(&mut board, &active_color, &mut move_list, false);
        if move_list.count == 0 {
            return String::new();
        }
        let idx = (seed as usize) % move_list.count;
        move_list.moves[idx].to_uci()
    }

    pub fn begin_search(&mut self, fen: &str, step_budget_ms: f64, max_depth: u8) {
        let FenInfo {
            board,
            active_color,
            halfmove_clock,
            ..
        } = Board::board_from_fen(fen);
        let mut params = SearchParams::new(&mut self.ctx, &self.game_history, halfmove_clock);
        let state = begin_iter(
            board,
            active_color,
            max_depth,
            0.0,
            step_budget_ms,
            halfmove_clock,
            &mut params,
        );
        self.search = Some(state);
    }

    pub fn step(&mut self) -> StepResult {
        let Some(mut state) = self.search.take() else {
            return StepResult {
                depth: 0,
                score: 0,
                done: true,
                uci: String::new(),
            };
        };
        {
            let mut params =
                SearchParams::new(&mut self.ctx, &self.game_history, state.fifty_count);
            step_iter(&mut state, &mut params);
        }
        let result = StepResult {
            depth: state.reached_depth,
            score: state.prev_score,
            done: state.done,
            uci: state.best_move.map(|m| m.to_uci()).unwrap_or_default(),
        };
        if !state.done {
            self.search = Some(state);
        }
        result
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
