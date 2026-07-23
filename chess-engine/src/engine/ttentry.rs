use crate::board::cell::Piece::{Bishop, Knight, Queen, Rook};
use crate::board::moves::move_structs::{Move, MoveType};
use std::num::NonZeroU16;

// 15-bit move encoding: from[0..5] | to[6..11] | promo[12..14]
// from != to for any legal chess move, so raw is never 0 and NonZeroU16 is always valid.
pub type CompactMove = NonZeroU16;

#[inline]
pub fn encode_move(mv: &Move) -> CompactMove {
    let from = mv.origin.row as u16 * 8 + mv.origin.col as u16;
    let to = mv.dest.row as u16 * 8 + mv.dest.col as u16;
    let promo: u16 = match mv.move_type {
        MoveType::Promotion(Queen) => 1,
        MoveType::Promotion(Rook) => 2,
        MoveType::Promotion(Bishop) => 3,
        MoveType::Promotion(Knight) => 4,
        _ => 0,
    };
    // SAFETY: from != to for any legal move, so (from | to<<6) != 0.
    unsafe { NonZeroU16::new_unchecked(from | (to << 6) | (promo << 12)) }
}

#[inline]
pub fn move_matches(cm: CompactMove, mv: &Move) -> bool {
    let from = mv.origin.row as u16 * 8 + mv.origin.col as u16;
    let to = mv.dest.row as u16 * 8 + mv.dest.col as u16;
    let promo: u16 = match mv.move_type {
        MoveType::Promotion(Queen) => 1,
        MoveType::Promotion(Rook) => 2,
        MoveType::Promotion(Bishop) => 3,
        MoveType::Promotion(Knight) => 4,
        _ => 0,
    };
    cm.get() == from | (to << 6) | (promo << 12)
}

// Field order minimises padding: u64(8) + i32(4) + Option<NonZeroU16>(2) + 3×u8(3) + pad(7) = 24 bytes.
// (was ~72 bytes when best_move was Option<Move>, which stored the full board snapshot)
#[derive(Clone, Copy, Default)]
pub struct TtEntry {
    pub key: u64,
    pub score: i32,
    pub best_move: Option<CompactMove>,
    pub depth: u8,
    pub generation: u8,
    pub flag: TtFlag,
}

// Alpha-beta does not always return an exact score; the flag encodes what we know:
// Exact      — score is reliable, reuse directly.
// LowerBound — real score is >= stored value (beta cutoff occurred).
// UpperBound — real score is <= stored value (no move improved alpha).
#[derive(Clone, Copy, PartialEq, Default)]
pub enum TtFlag {
    Exact,
    LowerBound,
    #[default]
    UpperBound,
}
