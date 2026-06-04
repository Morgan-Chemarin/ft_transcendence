import React, { useEffect, useRef } from "react";
import { initChess } from "./babylon/chessScene";
import type { WorkerRequest, WorkerResponse } from  "./webworker/types";
  import ChessWorker from
  "./webworker/chess.worker?worker";


export function App(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  //Vite nous permet d'instancier un worker comme ceci, et d'eviter la syntax plus verbeuse new URL(...)
  const worker = new ChessWorker();

  useEffect(() => {
	const onBabylonClick = (e: Event) => {
      const ev = e as CustomEvent<{ x: number; y: number }>;
      console.log("babylon-click coords:", ev.detail.x, ev.detail.y);
		worker.postMessage({ type: "move", fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1" } satisfies WorkerRequest);
		worker.onmessage = (e: MessageEvent<WorkerResponse>) => { console.log("Best move:", e.data.move); };
    };
    window.addEventListener("babylon-click", onBabylonClick as EventListener);

	if (!canvasRef.current) return;
	let cleanup: (() => void) | undefined;

	(async () => {
		cleanup = await initChess(canvasRef.current!);
	})();

	return () => {
		if (cleanup) cleanup();
		window.removeEventListener("babylon-click", onBabylonClick as EventListener);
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