import {
  Engine,
  Scene,
  ArcRotateCamera,
  HemisphericLight,
  MeshBuilder,
  Vector3,
  StandardMaterial,
  Color3,
  Mesh,
  ImportMeshAsync,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

// Crée les 64 cases du plateau en alternant deux couleurs
function createBoard(scene: Scene): void {
  const lightBeige = new StandardMaterial("LightBeige", scene);
  const lightBrown = new StandardMaterial("LightBrown", scene);
  lightBeige.diffuseColor = new Color3(240 / 255, 217 / 255, 181 / 255);
  lightBrown.diffuseColor = new Color3(181 / 255, 136 / 255, 99 / 255);
  lightBeige.specularColor = Color3.Black();
  lightBrown.specularColor = Color3.Black();

  let count = 0;
  for (let i = 1; i < 9; i++) {
    for (let j = 1; j < 9; j++) {
      count++;
      const tile = MeshBuilder.CreateBox(
        `tile_${i}_${j}`,
        { width: 1, height: 0.2, depth: 1 },
        scene,
      );
      tile.position = new Vector3(j, 0, i);
      tile.material = count % 2 === 0 ? lightBeige : lightBrown;
    }
    count++; // décalage pour que le motif s'inverse d'une ligne à l'autre
  }
}

// Charge pawn.glb et retourne le mesh racine renomme
async function loadPawn(sq: string, scene: Scene, isWhite: boolean): Promise<Mesh> {
  const result = await ImportMeshAsync("/models/pawn.glb", scene);
  const root = result.meshes[0] as Mesh;
  root.name = `piece_${sq}`;
  root.scaling = new Vector3(1.5, 1.5, 1.5);

  // coloriser via le premier mesh enfant qui a un materiau
  const mat = new StandardMaterial(`pawnMat_${sq}`, scene);
  mat.diffuseColor = isWhite ? new Color3(0.9, 0.9, 0.9) : new Color3(0.4, 0.4, 0.4);
  mat.specularColor = Color3.Black();
  result.meshes.forEach(m => { m.material = mat; });

  return root;
}

// Fonction pour cree les pieces, les placer et retourner une map case -> mesh
async function createPieces(scene: Scene): Promise<Map<string, Mesh>> {
  const pieceMap = new Map<string, Mesh>();
  const files = "abcdefgh";
  const whiteMat = new StandardMaterial("White", scene);
  whiteMat.diffuseColor = new Color3(0.9, 0.9, 0.9);
  whiteMat.specularColor = Color3.Black();
  const blackMat = new StandardMaterial("Black", scene);
  blackMat.diffuseColor = new Color3(0.3, 0.3, 0.3);
  blackMat.specularColor = Color3.Black();

  const pawnPromises: Promise<void>[] = [];

  for (let i = 1; i < 9; i++) {
    for (let j = 1; j < 9; j++) {
      if (!(i === 1 || i === 2 || i === 7 || i === 8)) continue;
      const sq = `${files[j - 1]}${i}`;
      const isWhite = i === 1 || i === 2;

      // if (i === 2 || i === 7) {
      //   // pions → modèle GLB
        const p = loadPawn(sq, scene, isWhite).then(root => {
          root.position = new Vector3(j, 0.1, i);
          pieceMap.set(sq, root);
        });
        pawnPromises.push(p);
      // } else {
      //   // autres pièces → boîte en attendant les autres modèles
      //   const piece = MeshBuilder.CreateBox(`piece_${sq}`, { width: 0.4, height: 0.4, depth: 0.4 }, scene);
      //   piece.position = new Vector3(j, 0.3, i);
      //   piece.material = isWhite ? whiteMat : blackMat;
      //   pieceMap.set(sq, piece);
      // }
    }
  }

  await Promise.all(pawnPromises);
  return pieceMap;
}

// Déplace une pièce visuellement et met à jour la map
export function applyMove(from: string, to: string, pieceMap: Map<string, Mesh>): void {
  const mesh = pieceMap.get(from);
  if (!mesh) return;
  pieceMap.get(to)?.dispose(); // capture

  mesh.position = new Vector3(to.charCodeAt(0) - 96, 0.1, parseInt(to[1]));
  pieceMap.set(to, mesh);
  pieceMap.delete(from);
}

// on clique sur une case ou une piece, retourne la position et si c'est une piece
function setupClickHandler(
  canvas: HTMLCanvasElement,
  scene: Scene,
  onSelect: (pos: [number, number], isPiece: boolean) => void
): () => void {

  const handler = (evt: MouseEvent) => {
    const pick = scene.pick(evt.offsetX, evt.offsetY);
    if (!pick.hit || !pick.pickedMesh) return;

    let found: Mesh | null = null;
    let isPiece = false;
    let current: any = pick.pickedMesh;

    while (current) {
      if (current.name.startsWith("piece_")) {
        found = current as Mesh;
        isPiece = true;
        break; // piece prioritaire sur la tile en dessous
      }
      if (current.name.startsWith("tile_"))
        found = current as Mesh;
      current = current.parent;
    }

    if (found)
      onSelect([found.position.x, found.position.z], isPiece);
  };

  canvas.addEventListener("click", handler);
  return () => canvas.removeEventListener("click", handler);
}

// Engine = lien entre BabylonJS et le <canvas> HTML
// Scene  = le "monde" 3D qui contient tous les objets
function createEngineAndScene(canvas: HTMLCanvasElement): { engine: Engine; scene: Scene } {
  const engine = new Engine(canvas, true);
  const scene = new Scene(engine);
  return { engine, scene };
}

// --- Caméra et lumière ---
function setupCamera(scene: Scene, canvas: HTMLCanvasElement): void {
  new HemisphericLight("light", new Vector3(1, 1, 1), scene);
  const camera = new ArcRotateCamera(
    "cam",
    3 * Math.PI / 2,
    Math.PI / 4,
    10,
    new Vector3(4.5, 0, 4.5),
    scene,
  );
  // contrôle souris : clic+glisser, molette, max zoom/dezoom
  camera.wheelPrecision = 10;
  camera.upperBetaLimit = Math.PI / 2;
  camera.lowerRadiusLimit = 7;
  camera.upperRadiusLimit = 50;
  camera.attachControl(canvas, true);
}

// Gere les deux clics joueur : 1er clic = selection piece, 2eme clic = arrivee
function setupClickDispatcher(
  canvas: HTMLCanvasElement,
  scene: Scene,
  pieceMap: Map<string, Mesh>
): () => void {
  let from: string = "";

  return setupClickHandler(canvas, scene, (pos, isPiece) => {
    const file = String.fromCharCode(96 + pos[0]); // 1->a
    const rank = pos[1];
    const sq = `${file}${rank}`;

    if (!from) {
      if (!isPiece) return; // premier clic doit etre sur une piece
      from = sq;
    } else {
      applyMove(from, sq, pieceMap);
      window.dispatchEvent(new CustomEvent("chess-move", { detail: { from, to: sq } }));
      from = "";
    }
  });
}


// --- Boucle de rendu ---
// resizeHandler gardé en référence pour pouvoir le retirer proprement
function setupRenderLoop(engine: Engine, scene: Scene): () => void {
  const resizeHandler = () => engine.resize();
  engine.runRenderLoop(() => scene.render());
  window.addEventListener("resize", resizeHandler);
  return () => {
    window.removeEventListener("resize", resizeHandler);
    try { engine.stopRenderLoop(); } catch {}
  };
}

export type ChessInit = {
  pieceMap: Map<string, Mesh>;
  cleanup: () => void;
};

// Boucle principale
export async function initChess(canvas: HTMLCanvasElement): Promise<ChessInit> {
  const { engine, scene } = createEngineAndScene(canvas);
  setupCamera(scene, canvas);
  createBoard(scene);
  const pieceMap = await createPieces(scene);

  const cleanupMove = setupClickDispatcher(canvas, scene, pieceMap);
  const cleanupRender = setupRenderLoop(engine, scene);

  return {
    pieceMap,
    cleanup: () => {
      cleanupMove();
      cleanupRender();
      scene.dispose();
      engine.dispose();
    },
  };
}

// Est ce que le bot m'envoie directement un FEN et donc je le parse et met les pieces
// et donc je doit garder l'ancien fen et faire la diff entre les deux pour avoir
// le move et faire des animations ?

// Babylon click = c1 + c2 (uci) /!\ promotions
//    -> React produit FEN et valide le move
//      -> React passe le fen et le move au worker
//      -> Worker compute et renvoie un nouveau move (e2e4q)
//    -> react produit FEN et valide le move
//    => on recommence

// Babylon → "player-move"{x1,z1,x2,z2} → React(chess.js valide, coords→FEN)
//   → worker(FEN) → React(FEN→coords) → "bot-move"{x1,z1,x2,z2} → Babylon

// Pour les 2 joueur contre je fait un algo different ou c'est au tour par tour ou bien
// on fait aussi le fen pour les deux ?
