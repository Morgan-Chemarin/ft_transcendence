use wasm_bindgen::prelude::*;

//pour l'instant renvoie true / false mais pourrait renvoyer une erreur detaillee
#[wasm_bindgen]
pub fn validate_move() -> bool {
    true
}

//Renvoie une string pour le back/front ? comment on le recupere pour mettre a jour le board
#[wasm_bindgen]
pub fn get_bot_move() -> String {
    "e2e4".into()
}
