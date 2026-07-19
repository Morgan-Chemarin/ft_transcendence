import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";
import { AuthProvider } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import { BrowserRouter } from "react-router-dom";
import { ToastProvider } from "./lib/toast";

createRoot(document.getElementById("root")! as HTMLElement).render(
  <React.StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <SocketProvider>
          <ToastProvider>
          <App />
          </ToastProvider>
        </SocketProvider>
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>
    
);

// function main() {
//   const worker = new Worker(new URL("./chess.worker.ts", import.meta.url), {
//     type: "module",
//   });

//   worker.onerror = (e: ErrorEvent) => {
//     console.error(
//       "Worker error:",
//       e.message,
//       "at",
//       e.filename,
//       "line",
//       e.lineno,
//     );
//   };

//   worker.onmessage = (e) => {
//     const move = e.data.move;
//     console.log("Bot move:", move);
//     document.getElementById("result")!.textContent = move; // affiche dans le DOM
//   };

//   document.getElementById("btn-bot")?.addEventListener("click", () => {
//     console.log("Click detected"); // est-ce que ça s'affiche au 2ème click ?
//     worker.postMessage({
//       fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
//     });
//   });
