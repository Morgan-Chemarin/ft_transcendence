import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

createRoot(document.getElementById("root")! as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);



// import {
//   Engine,
//   Scene,
//   ArcRotateCamera,
//   HemisphericLight,
//   MeshBuilder,
//   Vector3,
//   StandardMaterial,
//   Color3,
// } from "@babylonjs/core";

// // Crée les 64 cases du plateau en alternant deux couleurs
// function createBoard(scene: Scene): void {
//   const lightBeige = new StandardMaterial("LightBeige", scene);
//   const lightBrown = new StandardMaterial("LightBrown", scene);
//   lightBeige.diffuseColor = new Color3(240 / 255, 217 / 255, 181 / 255);
//   lightBrown.diffuseColor = new Color3(181 / 255, 136 / 255, 99 / 255);

//   let count = 0;
//   for (let i = 0; i < 8; i++) {
//     for (let j = 0; j < 8; j++) {
//       count++;
//       const tile = MeshBuilder.CreateBox(
//         `tile_${i}_${j}`,
//         { width: 1, height: 0.2, depth: 1 },
//         scene,
//       );
//       tile.position = new Vector3(i, 0, j);
//       tile.material = count % 2 === 0 ? lightBeige : lightBrown;
//     }
//     count++; // décalage pour que le motif s'inverse d'une ligne à l'autre
//   }
// }

// function main(): void {
//   // --- Initialisation BabylonJS ---
//   // Engine = lien entre BabylonJS et le <canvas> HTML
//   // Scene  = le "monde" 3D qui contient tous les objets
//   const canvas = document.getElementById("canvas") as HTMLCanvasElement;
//   const engine = new Engine(canvas, true);
//   const scene = new Scene(engine);

//   // --- Caméra et lumière ---
//   new HemisphericLight("light", new Vector3(0, 1, 1), scene);
//   const camera = new ArcRotateCamera(
//     "cam",
//     0,
//     Math.PI / 4,
//     16,
//     new Vector3(3.5, 0, 3.5),
//     scene,
//   );
//   camera.attachControl(canvas, true); // contrôle souris : clic+glisser, molette

//   createBoard(scene);

//   // --- Boucle de rendu ---
//   engine.runRenderLoop(() => scene.render());
//   window.addEventListener("resize", () => engine.resize());

//   // placeholder added to test the minimal : click in babylon -> to react -> to server -> to client -> to bot
//   // React want to catch THIS somewhere, so in reaction we can : ask server validation and if then it's bot turn, make the bot play
//   scene.onPointerDown = () => {
//     window.dispatchEvent(
//       new CustomEvent("babylon-click", {
//         detail: { x: scene.pointerX, y: scene.pointerY },
//       }),
//     );
//   }; // recuperer cette event en react
// }

// main();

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
