import React, { useEffect, useRef, useState } from "react";
import ChessWorker from "../webworker/chess.worker?worker";
import type { WorkerRequest, WorkerResponse } from "../webworker/types";

// Placeholder — the worker is instantiated once on mount and terminated on unmount,
// so the transposition table survives for the whole training session.
export function BotTrainingPage(): JSX.Element {
  const workerRef = useRef<InstanceType<typeof ChessWorker> | null>(null);
  const [lastMove, setLastMove] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);

  useEffect(() => {
    workerRef.current = new ChessWorker();
    workerRef.current.onmessage = (e: MessageEvent<WorkerResponse>) => {
      setLastMove(e.data.move);
      setThinking(false);
    };
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const requestMove = () => {
    setThinking(true);
    workerRef.current?.postMessage({
      type: "move",
      fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    } satisfies WorkerRequest);
  };

  return (
    <div style={{ padding: 32, color: "#fff" }}>
      <h1>Bot Training</h1>
      <p style={{ color: "#aaa" }}>Placeholder — training UI à venir.</p>

      <button
        onClick={requestMove}
        disabled={thinking}
        style={{
          marginTop: 16,
          padding: "8px 20px",
          background: thinking ? "#333" : "#646cff",
          color: "#fff",
          border: "none",
          borderRadius: 6,
          cursor: thinking ? "not-allowed" : "pointer",
        }}
      >
        {thinking ? "Thinking…" : "Ask bot (start pos)"}
      </button>

      {lastMove && (
        <p style={{ marginTop: 12 }}>
          Bot played: <code>{lastMove}</code>
        </p>
      )}
    </div>
  );
}
