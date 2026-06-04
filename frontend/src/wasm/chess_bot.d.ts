// Hand-written type stub mirroring what wasm-bindgen generates from lib.rs.
// The actual chess_bot.js and chess_bot_bg.wasm are produced inside Docker
// (see frontend/Dockerfile.dev) and are not committed. This file lets
// TypeScript and Zed resolve types without running the build.

export class ChessEngine {
  constructor();
  free(): void;
  find_best_move(fen: string): string;
  register_position(fen: string): void;
  new_game(): void;
}

export type InitInput =
  | RequestInfo
  | URL
  | Response
  | BufferSource
  | WebAssembly.Module;

export interface InitOutput {
  readonly memory: WebAssembly.Memory;
}

export default function init(options?: {
  module_or_path?: InitInput | Promise<InitInput>;
}): Promise<InitOutput>;
