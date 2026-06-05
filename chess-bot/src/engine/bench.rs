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

    // Reads BENCH_MAX_DEPTH from env (default 12).
    // CI:    BENCH_MAX_DEPTH=5 cargo test bench_ --profile bench-native --target x86_64-unknown-linux-gnu -- --nocapture
    // Local: cargo test bench_ --profile bench-native --target x86_64-unknown-linux-gnu -- --nocapture
    #[test]
    fn bench_find_best_move() {
        let max_depth: u8 = std::env::var("BENCH_MAX_DEPTH")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(12);

        for (label, fen) in POSITIONS {
            let fi = Board::board_from_fen(fen);
            println!("\n[bench] {label}  (max depth = {max_depth})");

            for depth in 1..=max_depth {
                let mut board = fi.board.clone();
                let color = fi.active_color;
                board.sync_hash(color);

                let mut ctx = SearchContext::new();
                let history = HashMap::new();
                let mut params = SearchParams::new(&mut ctx, &history, 0);

                let start = Instant::now();
                find_best_move(&mut board, color, depth, i32::MIN, i32::MAX, &mut params);
                let ms = start.elapsed().as_millis().max(1);

                println!(
                    "  depth {:2} : {:6}ms | {:8}k nodes | {} nps",
                    depth,
                    ms,
                    ctx.stats.nodes / 1000,
                    ctx.stats.nodes as u64 * 1000 / ms as u64,
                );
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
