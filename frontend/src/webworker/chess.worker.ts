// This Web Worker runs the chess bot in a background thread so the minimax
// search never blocks the main thread or freezes the UI.
//
// Startup sequence:
//   1. The WASM binary is fetched and compiled once (wasmReady Promise).
//   2. A ChessEngine instance is created; it holds all Rust-side state.
//   3. The worker then listens for messages from the main thread.
//
// Message protocol — see ./types.ts for the full shapes:
//   { type: "move",  fen: string }  → compute best move, reply with { move }
//   { type: "reset" }               → reset internal game state, no reply
//
// Communication uses postMessage (structured clone); the origin filter matters
// in production to avoid accepting messages from untrusted frames.
// https://developer.mozilla.org/fr/docs/Web/API/Window/postMessage

import init, { ChessEngine } from "../wasm/chess_bot.js";
import wasmUrl from "../wasm/chess_bot_bg.wasm?url";
import type { WorkerRequest, WorkerResponse } from "./types.js";

let engine: ChessEngine | null = null;

// Start loading the WASM module immediately so it's ready before the first message arrives.
const wasmReady = init({ module_or_path: wasmUrl }).then(() => {
  engine = new ChessEngine();
});

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  // First message may arrive before WASM finishes loading — await if needed.
  if (!engine) await wasmReady;

  if (e.data.type === "reset") {
    engine!.new_game();
    return;
  }

  console.log("Worker received:", e.data.fen);
  const move = engine!.find_best_move(e.data.fen);

  self.postMessage({ move } satisfies WorkerResponse);
};
