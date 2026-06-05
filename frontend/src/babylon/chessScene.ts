import {
  Engine,
  Scene,
  ArcRotateCamera,
  HemisphericLight,
  MeshBuilder,
  Vector3,
  StandardMaterial,
  Color3,
} from "@babylonjs/core";

// Crée les 64 cases du plateau en alternant deux couleurs
function createBoard(scene: Scene): void {
  const lightBeige = new StandardMaterial("LightBeige", scene);
  const lightBrown = new StandardMaterial("LightBrown", scene);
  lightBeige.diffuseColor = new Color3(240 / 255, 217 / 255, 181 / 255);
  lightBrown.diffuseColor = new Color3(181 / 255, 136 / 255, 99 / 255);

  let count = 0;
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      count++;
      const tile = MeshBuilder.CreateBox(
        `tile_${i}_${j}`,
        { width: 1, height: 0.2, depth: 1 },
        scene,
      );
      tile.position = new Vector3(i, 0, j);
      tile.material = count % 2 === 0 ? lightBeige : lightBrown;
    }
    count++; // décalage pour que le motif s'inverse d'une ligne à l'autre
  }
}

// Fonction pour cree les pieces et les placer
async function createPieces(scene: Scene): Promise<void> {
	const whiteMat = new StandardMaterial("White", scene);
	whiteMat.diffuseColor = new Color3(0.9, 0.9, 0.9);
	const blackMat = new StandardMaterial("Black", scene);
	blackMat.diffuseColor = new Color3(0.3, 0.3, 0.3);

	for (let i = 0; i < 8; i++) {
		for (let j = 0; j < 8; j++) {
			if (i === 0 || i === 1 || i === 6 || i === 7) {
				const piece = MeshBuilder.CreateBox(`piece_${i}_${j}`, { width: 0.4, height: 0.4, depth: 0.4 }, scene);
				piece.position = new Vector3(i, 0.3, j);
				piece.material = (i === 0 || i === 1) ? blackMat : whiteMat;
			}
		}
	}
}

export async function initChess(canvas: HTMLCanvasElement): Promise<() => void> {
  // --- Initialisation BabylonJS ---
  // Engine = lien entre BabylonJS et le <canvas> HTML
  // Scene  = le "monde" 3D qui contient tous les objets
  const engine = new Engine(canvas, true);
  const scene = new Scene(engine);

  // --- Caméra et lumière ---
  new HemisphericLight("light", new Vector3(0, 1, 1), scene);
  const camera = new ArcRotateCamera(
    "cam",
    0,
    Math.PI / 4,
    16,
    new Vector3(3.5, 0, 3.5),
    scene,
  );
  // contrôle souris : clic+glisser, molette, max zoom/dezoom
  camera.wheelPrecision = 10;
  camera.upperBetaLimit = Math.PI / 2;
  camera.lowerRadiusLimit = 7;
  camera.upperRadiusLimit = 50;
  camera.attachControl(canvas, true); 

  createBoard(scene);
  await createPieces(scene);
  // placeholder added to test the minimal : click in babylon -> to react -> to server -> to client -> to bot
  // React want to catch THIS somewhere, so in reaction we can : ask server validation and if then it's bot turn, make the bot play
  scene.onPointerDown = () => {
    window.dispatchEvent(
      new CustomEvent("babylon-click", {
        detail: { x: scene.pointerX, y: scene.pointerY },
      }),
    );
  }; // recuperer cette event en react

  // --- Boucle de rendu ---
  engine.runRenderLoop(() => scene.render());

  window.addEventListener("resize", () => engine.resize());
  return () => {
	window.removeEventListener("resize", () => engine.resize());
	scene.onPointerDown = null;
    try {
      engine.stopRenderLoop();
    } catch {}
    scene.dispose();
    engine.dispose();
  };
}