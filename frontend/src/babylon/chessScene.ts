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

// Fonction pour cree les pieces et les placer
async function createPieces(scene: Scene): Promise<void> {
	const whiteMat = new StandardMaterial("White", scene);
	whiteMat.diffuseColor = new Color3(0.9, 0.9, 0.9);
	whiteMat.specularColor = Color3.Black();
	const blackMat = new StandardMaterial("Black", scene);
	blackMat.diffuseColor = new Color3(0.3, 0.3, 0.3);
	blackMat.specularColor = Color3.Black();

	for (let i = 1; i < 9; i++) {
		for (let j = 1; j < 9; j++) {
			if (i === 1 || i === 2 || i === 7 || i === 8) {
				const piece = MeshBuilder.CreateBox(`piece_${i}_${j}`, { width: 0.4, height: 0.4, depth: 0.4 }, scene);
				piece.position = new Vector3(j, 0.3, i);
				piece.material = (i === 1 || i === 2) ? whiteMat : blackMat;
			}
		}
	}
}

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

export async function initChess(canvas: HTMLCanvasElement): Promise<() => void> {
  // --- Initialisation BabylonJS ---
  // Engine = lien entre BabylonJS et le <canvas> HTML
  // Scene  = le "monde" 3D qui contient tous les objets
  const engine = new Engine(canvas, true);
  const scene = new Scene(engine);

  // --- Caméra et lumière ---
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

  createBoard(scene);
  await createPieces(scene);
  let old_file: string;
  let old_rank: number;
  const highlightMat = new StandardMaterial("highlight", scene);
  highlightMat.diffuseColor = new Color3(1, 0.8, 0);
  highlightMat.emissiveColor = new Color3(0.3, 0.2, 0);
  const cleanupClick = setupClickHandler(canvas, scene, (pos) => {
    const [x, z] = pos;

    const file = String.fromCharCode(96 + x); // 1->a
    const rank = z;
    console.log(`square = ${old_file}${old_rank}->${file}${rank}`);
    old_file = file;
    old_rank = rank;
  });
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
  cleanupClick();
    try {
      engine.stopRenderLoop();
    } catch {}
    scene.dispose();
    engine.dispose();
  };
}