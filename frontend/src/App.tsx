import React, { useEffect, useRef } from "react";
import { initChess } from "./babylon/chessScene";

export function App(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
	const onBabylonClick = (e: Event) => {
      const ev = e as CustomEvent<{ x: number; y: number }>;
      console.log("babylon-click coords:", ev.detail.x, ev.detail.y);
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