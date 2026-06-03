import init, { get_bot_move } from "../wasm/chess_wasm.js";
import wasmUrl from "../wasm/chess_wasm_bg.wasm?url";
import type { WorkerRequest, WorkerResponse } from "./types.js";

let isReady = false;

const wasmReady = init({ module_or_path: wasmUrl });

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  console.log("Worker received:", e.data.fen);
  if (!isReady) await wasmReady;

  console.log("WASM ready, calling get_bot_move...");
  const move = get_bot_move(e.data.fen);
  console.log("Move computed:", move);

  self.postMessage({ move } satisfies WorkerResponse);
};

// This is a Web Worker (kind of browser thread) that runs the minimax aside (so it doesn't freeze the UI).
// It loads a WebAssembly module once on first use (it contains the rust compiled code (.wasm), and the generated glue js (.js) and the types translation (.ts))
// then listens for messages containing a chess position (FEN string),
// computes the bot's best move, and sends it back to the front.

// https://developer.mozilla.org/fr/docs/Web/API/Window/postMessage
// Les arguments de PostMessage sont important, on peut filtrer selon l'origin de la demande
