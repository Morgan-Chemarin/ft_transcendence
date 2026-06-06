import React, { useEffect, useRef } from "react";
import { initChess, applyMove } from "./babylon/chessScene";
import type { ChessInit } from "./babylon/chessScene";
import type { WorkerRequest, WorkerResponse } from "./webworker/types";
import ChessWorker from "./webworker/chess.worker?worker";

export function App(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  //Vite nous permet d'instancier un worker comme ceci, et d'eviter la syntax plus verbeuse new URL(...)
  // useRef pour garder le worker et la pieceMap sans déclencher de re-render
  const workerRef = useRef<InstanceType<typeof ChessWorker> | null>(null);
  const chessInitRef = useRef<ChessInit | null>(null);

  useEffect(() => {
    workerRef.current = new ChessWorker();
    // quand le bot répond, on applique son move visuellement
    workerRef.current.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const move = e.data.move;
      console.log("Best move:", move);
      if (!move || move.length < 4 || !chessInitRef.current) return;
      applyMove(move.slice(0, 2), move.slice(2, 4), chessInitRef.current.pieceMap);
    };

	const onBabylonClick = (e: Event) => {
      const ev = e as CustomEvent<{ x: number; y: number }>;
    //   console.log("babylon-click coords:", ev.detail.x, ev.detail.y);
      workerRef.current?.postMessage({ type: "move", fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1" } satisfies WorkerRequest);
    };
    window.addEventListener("babylon-click", onBabylonClick as EventListener);

	if (!canvasRef.current) return;
	let cancelled = false;

	(async () => {
		const init = await initChess(canvasRef.current!);
		if (cancelled) {
			init.cleanup();
		} else {
			chessInitRef.current = init;
		}
	})();

	return () => {
		cancelled = true;
		chessInitRef.current?.cleanup();
		chessInitRef.current = null;
		window.removeEventListener("babylon-click", onBabylonClick as EventListener);
		workerRef.current?.terminate();
		workerRef.current = null;
	};
  }, []);

  return (
	<div style={{ height: "100vh", background: "#1a1a1a", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", padding: 20 }}>
	  <h1>
		Hello World
	  </h1>

	  <div id="babylon-window" style={{ width: "75vw", height: "75vh", borderRadius: 8, overflow: "hidden", boxShadow: "0 8px 32px rgba(0,0,0,0.6)" }}>
		<canvas id="canvas" ref={canvasRef} style={{ width: "100%", height: "100%", display: "block" }} />
	  </div>
	</div>
  );
}