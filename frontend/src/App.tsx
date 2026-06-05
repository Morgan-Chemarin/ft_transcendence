import React, { useEffect, useRef } from "react";
import { initChess } from "./babylon/chessScene";
import type { WorkerRequest, WorkerResponse } from "./webworker/types";
import ChessWorker from "./webworker/chess.worker?worker";

export function App(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // useRef keeps the worker alive even after re-renders, without triggering the rerender.
  // without a ref, it would create a new worker (engine) on each render
  const workerRef = useRef<InstanceType<typeof ChessWorker> | null>(null);

  //use effect = du code avec side effects (interact with DOM, workers, timers event listeners ...)
  // It is used to execute code once React updated the DOM, and clean when the component disapear
  useEffect(() => {
    // Once we have our worker, we can bind our ChessWorker : the WASM module
    // and waits for FEN positions to compute moves in a background thread.
    workerRef.current = new ChessWorker();
    // now we can plug our handler if the worker send us a msg
    workerRef.current.onmessage = (e: MessageEvent<WorkerResponse>) => {
      console.log("Best move:", e.data.move);
    };

    const onBabylonClick = (e: Event) => {
      const ev = e as CustomEvent<{ x: number; y: number }>;
      console.log("babylon-click coords:", ev.detail.x, ev.detail.y);
      workerRef.current?.postMessage({
        type: "move",
        fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
      } satisfies WorkerRequest);
    };
    window.addEventListener("babylon-click", onBabylonClick as EventListener);

    if (!canvasRef.current) return;
    //Cancled prevent race condition between the async initChess and the effect cleanup
    //Thus the engine is cleaned even if the cleanup function ran first
    let cancelled = false;
    let cleanup: (() => void) | undefined;

    (async () => {
      const fn = await initChess(canvasRef.current!);
      if (cancelled) {
        fn();
      } else {
        cleanup = fn;
      }
    })();

    return () => {
      cancelled = true;
      if (cleanup) cleanup();
      window.removeEventListener(
        "babylon-click",
        onBabylonClick as EventListener,
      );
      //we terminate our worker on unmount
      workerRef.current?.terminate();
      workerRef.current = null;
    };
    //[] as second argument of useEffect means : run only one time at mount : otherwise it would return at each render
  }, []);

  return (
    <div
      style={{
        height: "100vh",
        background: "#1a1a1a",
        color: "#fff",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: 20,
      }}
    >
      <h1>Hello World</h1>

      <div
        id="babylon-window"
        style={{
          width: "75vw",
          height: "75vh",
          borderRadius: 8,
          overflow: "hidden",
          boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
        }}
      >
        <canvas
          id="canvas"
          ref={canvasRef}
          style={{ width: "100%", height: "100%", display: "block" }}
        />
      </div>
    </div>
  );
}
