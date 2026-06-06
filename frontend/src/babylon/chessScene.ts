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
} from "@babylonjs/core";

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

	for (let i = 1; i < 9; i++) {
		for (let j = 1; j < 9; j++) {
			if (i === 1 || i === 2 || i === 7 || i === 8) {
				const sq = `${files[j - 1]}${i}`;
				const piece = MeshBuilder.CreateBox(`piece_${sq}`, { width: 0.4, height: 0.4, depth: 0.4 }, scene);
				piece.position = new Vector3(j, 0.3, i);
				piece.material = (i === 1 || i === 2) ? whiteMat : blackMat;
				pieceMap.set(sq, piece);
			}
		}
	}
	return pieceMap;
}

// Déplace une pièce visuellement et met à jour la map
export function applyMove(from: string, to: string, pieceMap: Map<string, Mesh>): void {
  const mesh = pieceMap.get(from);
  if (!mesh) return;
  pieceMap.get(to)?.dispose(); // capture
  mesh.position = new Vector3(to.charCodeAt(0) - 96, 0.3, parseInt(to[1]));
  pieceMap.set(to, mesh);
  pieceMap.delete(from);
}

// on clique sur une case cela le prend en compte et garde mesh.position(x,z)
function setupClickHandler(
  canvas: HTMLCanvasElement,
  scene: Scene,
  onSelect: (pos: [number, number]) => void
): () => void {

  const handler = (evt: MouseEvent) => {
    const pick = scene.pick(evt.offsetX, evt.offsetY);
    if (!pick.hit || !pick.pickedMesh) return;

    let mesh = pick.pickedMesh as Mesh;
    let current = mesh.parent;
    while (current)
    {
      if (current.name.startsWith("tile_"))
        mesh = current as Mesh;
        current = current.parent;
    }

    if (mesh.name.startsWith("tile_")) {
      onSelect([mesh.position.x, mesh.position.z]);
    }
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

// Gere le log des coups (deux clics = un move)
function setupMoveLogger(canvas: HTMLCanvasElement, scene: Scene): () => void {
  let old_file: string;
  let old_rank: number;
  const highlightMat = new StandardMaterial("highlight", scene);
  highlightMat.diffuseColor = new Color3(1, 0.8, 0);
  highlightMat.emissiveColor = new Color3(0.3, 0.2, 0);

  return setupClickHandler(canvas, scene, (pos) => {
    const [x, z] = pos;
    const file = String.fromCharCode(96 + x); // 1->a
    const rank = z;
    console.log(`move: ${old_file}${old_rank}->${file}${rank}`); //print le move en console
    old_file = file;
    old_rank = rank;
  });
}

// placeholder added to test the minimal : click in babylon -> to react -> to server -> to client -> to bot
// React want to catch THIS somewhere, so in reaction we can : ask server validation and if then it's bot turn, make the bot play
function setupPointerDispatcher(scene: Scene): () => void {
  scene.onPointerDown = () => {
    window.dispatchEvent(
      new CustomEvent("babylon-click", {
        detail: { x: scene.pointerX, y: scene.pointerY },
      }),
    );
  }; // recuperer cette event en react
  return () => { scene.onPointerDown = null; };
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

  const cleanupMove = setupMoveLogger(canvas, scene);
  const cleanupDispatcher = setupPointerDispatcher(scene);
  const cleanupRender = setupRenderLoop(engine, scene);

  return {
    pieceMap,
    cleanup: () => {
      cleanupMove();
      cleanupDispatcher();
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
