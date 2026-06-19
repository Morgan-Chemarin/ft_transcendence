export type WorkerRequest =
  | { type: "move"; fen: string }
  | { type: "reset" };

export type WorkerResponse = { move: string };
