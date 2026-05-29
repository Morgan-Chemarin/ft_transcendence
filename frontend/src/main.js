import init, { get_bot_move } from "./wasm/chess_wasm.js";

async function main() {
  await init();

  document.getElementById("btn-bot").addEventListener("click", () => {
    document.getElementById("result").textContent =
      "get_bot_move: " +
      get_bot_move(
        "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
      );
  });
}

main();
