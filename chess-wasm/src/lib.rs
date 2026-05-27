use wasm_bindgen::prelude::*;

//pour l'instant renvoie true / false mais pourrait renvoyer une erreur detaillee
#[wasm_bindgen]
pub fn validate_move() -> bool {
    true
}

//Renvoie une string pour le back/front ? comment on le recupere pour mettre a jour le board
//Si j'ai bien compris la stack react / babylon -> react doit recuperer de babylon un click sur un "babylon mesh", et babylone peut lui dire : il a clique sur la case "e2"
#[wasm_bindgen]
pub fn get_bot_move() -> String {
    "e2e4".into()
}

//ou stocker l'etat du board ? js ? fonction rust ? babylon ?
