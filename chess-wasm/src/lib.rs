use wasm_bindgen::prelude::*;

// #[derive(Clone, PartialEq)]
// pub struct Coord {
//     col: u8,
//     row: u8,
// }

// #[derive(Clone, PartialEq)]
// pub enum Piece {
//     Pawn,
//     Rook,
//     Knight,
//     Bishop,
//     King,
//     Queen,
// }

// #[derive(Clone, PartialEq)]
// pub enum Cell {
//     Free,
//     Occupied(Piece, Color),
// }

// #[derive(Clone, PartialEq)]
// enum Color {
//     White,
//     Black,
// }

// #[derive(Clone, PartialEq)]
// pub struct CastleRights {
//     long: bool,
//     short: bool,
// }

// le back envoie une str qui code l'etat actuel du board en argument : fen
// rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1
// │                                              │ │    │  │ └─ numéro de coup
// │                                              │ │    │  └─── compteur règle des 50 coups
// │                                              │ │    └─────── case en passant possible
// │                                              │ └──────────── droits de roque restants
// │                                              └────────────── trait (b=noir, w=blanc)
// └───────────────────────────────────────────────────────────── grille (8→1, / = nouvelle rangée, chiffre = cases vides)
// ca implique de faire un fen encoder(cote front react/babylon) / decoder (cote wasm)
// on renvoie le coup du bot : une string <orgin><dest> : e2e4 (attention aux promotions, mise en echec, endgame, roques ..)
//

static mut COUNTER: usize = 0;

#[wasm_bindgen]
pub fn get_bot_move(fen: &str) -> String {
    let possible_moves = ["e2e4", "d2d4", "g1f3", "c2c4", "b1c3"];

    let index = unsafe {
        COUNTER += 1;
        COUNTER % possible_moves.len()
    };

    format!(
        "fen received: {fen}\nMove = {:?}",
        possible_moves[index].to_string()
    )
}

//Si j'ai bien compris la stack react / babylon -> react doit recuperer de babylon un click sur un "babylon mesh", et babylone peut lui dire : il a clique sur la case "e2"

// pub struct FenInfo {
//     pub board: Board,
//     pub active_color: Color,
//     pub halfmove_clock: u32,
//     pub fullmove: u32,
// }

// #[derive(Clone, PartialEq)]
// pub struct Board {
//     pub grid: [[Cell; 8]; 8],
//     pub white_castle: CastleRights,
//     pub black_castle: CastleRights,
//     pub white_king: Coord,
//     pub black_king: Coord,
//     pub en_passant: Option<Coord>,
//     pub check: Option<Coord>,
//     pub score: i32,
//     pub non_pawn_material: i32,
//     pub hash: u64,
// }

// fn parse_fen(fen: &str) -> Option<FenInfo> {
// let mut parts = fen.split_ascii_whitespace();
// if let (Some(grid), Some(color), Some(castles), Some(enpassant), Some(fiftycount), Some(ply)) = (
//     parts.next(),
//     parts.next(),
//     parts.next(),
//     parts.next(),
//     parts.next(),
//     parts.next(),
// ) {
//     let board: Vec<Vec<u8>> = Vec::new();

//     let halfmove_clock = match fiftycount.parse() {
//         Err(e) => {
//             eprintln!("Error parsing fen : {e}");
//             return None;
//         }
//         Ok(v) => v,
//     };

//     let fullmove = match ply.parse() {
//         Err(e) => {
//             eprintln!("Error parsing fen : {e}");
//             return None;
//         }
//         Ok(v) => v,
//     };

//     FenInfos {
//         board,
//         color,
//         halfmove_clock,
//         fullmove,
//     }
// } else {
//     eprintln!("Error parsing fen");
//     None
// }
// None
// }
