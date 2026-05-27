import init, { validate_move, get_bot_move } from "./wasm/chess_wasm.js";

async function main() {
  await init();

  document.getElementById("btn-validate").addEventListener("click", () => {
    document.getElementById("result").textContent =
      "validate_move: " + validate_move();
  });

  document.getElementById("btn-bot").addEventListener("click", () => {
    document.getElementById("result").textContent =
      "get_bot_move: " + get_bot_move();
  });
}

main();
