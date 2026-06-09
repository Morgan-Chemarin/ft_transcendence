#[cfg(test)]
mod bench_tests {
    use std::collections::HashMap;
    use std::time::Instant;

    use super::super::tests::perft;
    use crate::Board;
    use crate::board::cell::Color::White;
    use crate::engine::minimax::find_best_move;
    use crate::engine::search_context::{SearchContext, SearchParams};

    const POSITIONS: &[(&str, &str)] = &[
        (
            "start",
            "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
        ),
        (
            "kiwipete",
            "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
        ),
    ];

    // Reads BENCH_MAX_DEPTH and QSEARCH_DEPTH from env (defaults 12 and 4).
    // CI:    BENCH_MAX_DEPTH=5 cargo test bench_ --profile bench-native --target x86_64-unknown-linux-gnu -- --nocapture
    // Local: cargo test bench_ --profile bench-native --target x86_64-unknown-linux-gnu -- --nocapture
    #[test]
    fn bench_find_best_move() {
        let max_depth: u8 = std::env::var("BENCH_MAX_DEPTH")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(12);
        let qsearch_depth: i8 = std::env::var("QSEARCH_DEPTH")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(4);

        for (label, fen) in POSITIONS {
            let fi = Board::board_from_fen(fen);
            println!(
                "\n[bench] {label}  (max depth = {max_depth}, qsearch depth = {qsearch_depth})"
            );
            println!(
                "  {:>7}  {:>6}  {:>10}  {:>10}  {:>10}  {:>6}  {:>6}",
                "depth", "ms", "nodes", "q-nodes", "nps", "EBF", "cut%"
            );

            let mut prev_nodes: u64 = 0;
            for depth in 1..=max_depth {
                let mut board = fi.board.clone();
                let color = fi.active_color;
                board.sync_hash(color);

                let mut ctx = SearchContext::new();
                let history = HashMap::new();
                let mut params = SearchParams::new(&mut ctx, &history, 0);
                params.qsearch_depth = qsearch_depth;

                let start = Instant::now();
                find_best_move(&mut board, color, depth, i32::MIN, i32::MAX, &mut params);
                let ms = start.elapsed().as_millis().max(1);

                let nodes = ctx.stats.nodes;
                let q_nodes = ctx.stats.quiescence_nodes;
                let total_nodes = nodes + q_nodes;
                let nps = total_nodes * 1000 / ms as u64;
                let ebf = if prev_nodes > 0 {
                    nodes as f64 / prev_nodes as f64
                } else {
                    0.0
                };
                let cut_pct = if nodes > 0 {
                    ctx.stats.cutoffs as f64 * 100.0 / nodes as f64
                } else {
                    0.0
                };

                println!(
                    "  {:>7}  {:>6}  {:>10}  {:>10}  {:>10}  {:>6.2}  {:>5.1}%",
                    depth, ms, nodes, q_nodes, nps, ebf, cut_pct
                );
                prev_nodes = nodes;
            }
        }
    }

    // Reads BENCH_PERFT_DEPTH from env (default 5).
    // Depth 5 = 4 865 609 nodes from start — prend ~1s en release.
    #[test]
    fn bench_perft() {
        let max_depth: u8 = std::env::var("BENCH_PERFT_DEPTH")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(5);

        println!();
        for depth in 1..=max_depth {
            let mut board = Board::init_board();
            let start = Instant::now();
            let nodes = perft(&mut board, White, depth);
            let ms = start.elapsed().as_millis().max(1);
            println!(
                "[bench] perft d{depth} : {:6}ms | {:8} nodes | {} nps",
                ms,
                nodes,
                nodes * 1000 / ms as u64,
            );
        }
    }
}
