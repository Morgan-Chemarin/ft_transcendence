#[cfg(target_arch = "wasm32")]
fn main() {}

#[cfg(not(target_arch = "wasm32"))]
fn main() {
    use std::collections::HashMap;
    use std::time::{Duration, Instant};
    use chess_engine::board::Board;
    use chess_engine::board::fen::FenInfo;
    use chess_engine::engine::minimax::find_best_move;
    use chess_engine::engine::search_context::{SearchContext, SearchParams};

    let fen = "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1";
    let depth: u8 = std::env::var("FLAMEGRAPH_DEPTH")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(7);
    let target_secs: u64 = std::env::var("FLAMEGRAPH_SECS")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(10);

    println!("profiling depth={depth} for {target_secs}s ...");

    let guard = pprof::ProfilerGuard::new(1000).unwrap();

    let deadline = Instant::now() + Duration::from_secs(target_secs);
    let mut iters = 0u64;
    while Instant::now() < deadline {
        let FenInfo { mut board, active_color, .. } = Board::board_from_fen(fen);
        board.sync_hash(active_color);

        let mut ctx = SearchContext::new();
        let history = HashMap::new();
        let mut params = SearchParams::new(&mut ctx, &history, 0);
        find_best_move(&mut board, active_color, depth, i32::MIN, i32::MAX, &mut params);
        iters += 1;
    }
    println!("{iters} iterations done");

    let report = guard.report().build().unwrap();
    let file = std::fs::File::create("flamegraph.svg").unwrap();
    report.flamegraph(file).unwrap();
    println!("flamegraph.svg written");
}
