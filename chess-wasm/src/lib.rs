use wasm_bindgen::prelude::*;

// le back envoie une str qui code l'etat actuel du board en argument : fen
// rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1 -> a documenter
// ca implique de faire un fen encoder / decoder
// on renvoie le coup du bot : une string <orgin><dest> : e2e4 (attention aux promotions, mise en echec, endgame, roques ..)
#[wasm_bindgen]
pub fn get_bot_move(fen: &str) -> String {
    let bot_move = "e2e4";
    format!("fen : {fen}\n bot_move : {bot_move}")
}

//Si j'ai bien compris la stack react / babylon -> react doit recuperer de babylon un click sur un "babylon mesh", et babylone peut lui dire : il a clique sur la case "e2"
