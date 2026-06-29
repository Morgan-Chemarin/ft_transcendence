import {
  Engine,
  Scene,
  ArcRotateCamera,
  ArcRotateCameraPointersInput,
  HemisphericLight,
  MeshBuilder,
  Vector3,
  StandardMaterial,
  Color3,
  Mesh,
  ImportMeshAsync,
  Animation,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

export const PIECE_MODELS: Record<string, string> = {
  P: "/models/pawn.glb",
  R: "/models/Rook.glb",
  N: "/models/Knight.glb",
  B: "/models/Bishop.glb",
  Q: "/models/Queen.glb",
  K: "/models/King.glb",
};

export const PIECE_SCALES: Record<string, { s: number; y: number }> = {
  P: { s: 0.2,  y: 0.1  },
  R: { s: 20.0, y: 0.08 },
  N: { s: 20.0, y: 0.08 },
  B: { s: 20.0, y: 0.08 },
  Q: { s: 20.0, y: 0.08 },
  K: { s: 0.2,  y: 0.08 },
};

const BACK_RANK = ["R", "N", "B", "Q", "K", "B", "N", "R"];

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

async function loadPiece(
  sq: string,
  pieceCode: string,
  scene: Scene,
): Promise<{ root: Mesh; yOffset: number }> {
  const key = pieceCode.toUpperCase();
  const modelPath = PIECE_MODELS[key] ?? "/models/Pawn.glb";
  const isWhite = pieceCode === key;
  const { s, y: yOffset } = PIECE_SCALES[key] ?? { s: 1.5, y: 0.1 };

  const result = await ImportMeshAsync(modelPath, scene);
  const root = result.meshes[0] as Mesh;
  root.name = `piece_${sq}`;
  root.metadata = { isWhite, type: key };
  root.scaling = new Vector3(s, s, s);
  if (!isWhite) root.rotation.y = Math.PI;

  const mat = new StandardMaterial(`pieceMat_${sq}`, scene);
  mat.diffuseColor = isWhite ? new Color3(0.9, 0.9, 0.9) : new Color3(0.4, 0.4, 0.4);
  mat.specularColor = Color3.Black();
  result.meshes.forEach(m => { m.material = mat; });

  return { root, yOffset };
}

async function createPieces(scene: Scene): Promise<Map<string, Mesh>> {
  const pieceMap = new Map<string, Mesh>();
  const files = "abcdefgh";
  const promises: Promise<void>[] = [];

  for (let i = 1; i < 9; i++) {
    for (let j = 1; j < 9; j++) {
      if (!(i === 1 || i === 2 || i === 7 || i === 8)) continue;
      const sq = `${files[j - 1]}${i}`;
      const isWhite = i === 1 || i === 2;

      const base = (i === 2 || i === 7) ? "P" : BACK_RANK[j - 1];
      const pieceCode = isWhite ? base : base.toLowerCase();

      const p = loadPiece(sq, pieceCode, scene)
        .then(({ root, yOffset }) => {
          root.position = new Vector3(j, yOffset, i);
          pieceMap.set(sq, root);
        })
        .catch((err: unknown) => {
          console.error(`Failed to load piece ${pieceCode} at ${sq}:`, err);
        });
      promises.push(p);
    }
  }

  await Promise.all(promises);
  return pieceMap;
}

// Déplace une pièce visuellement et met à jour la map
export function applyMove(from: string, to: string, pieceMap: Map<string, Mesh>, scene?: Scene): void {
  const mesh = pieceMap.get(from);
  if (!mesh) return;
  pieceMap.get(to)?.dispose(); // capture

  const target = new Vector3(to.charCodeAt(0) - 96, mesh.position.y, parseInt(to[1]));
  pieceMap.set(to, mesh);
  pieceMap.delete(from);

  if (scene) {
    const start = mesh.position.clone();
    const anim = new Animation("move", "position", 60, Animation.ANIMATIONTYPE_VECTOR3, Animation.ANIMATIONLOOPMODE_CONSTANT);
    anim.setKeys([
      { frame: 0,  value: start },
      { frame: 12, value: new Vector3(target.x, start.y + 1.5, target.z) },
      { frame: 24, value: target },
    ]);
    mesh.animations = [anim];
    scene.beginAnimation(mesh, 0, 24, false);
  } else {
    mesh.position = target;
  }
}

// on clique sur une case ou une piece, retourne la position et si c'est une piece
function setupClickHandler(
  canvas: HTMLCanvasElement,
  scene: Scene,
  onSelect: (pos: [number, number], isPiece: boolean) => void
): () => void {
  let downX = 0, downY = 0;
  const onDown = (e: PointerEvent) => { downX = e.clientX; downY = e.clientY; };
  canvas.addEventListener("pointerdown", onDown);

  const handler = (evt: MouseEvent) => {
    const dx = evt.clientX - downX, dy = evt.clientY - downY;
    if (dx * dx + dy * dy > 25) return; // ignore si drag > 5px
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
  return () => {
    canvas.removeEventListener("click", handler);
    canvas.removeEventListener("pointerdown", onDown);
  };
}

// Charge le plateau 3D GLB
async function loadChessBoard(scene: Scene): Promise<void> {
  if (scene.isDisposed) return;
  const result = await ImportMeshAsync("/models/chess_board.glb", scene);
  const root = result.meshes[0];
  root.name = "chess_board_glb";
  root.position = new Vector3(4.5, -0.48, 4.4);
  root.rotation = new Vector3(0, 0, 0);
  root.scaling = new Vector3(-17.6, 17.6, 17.6);
  result.meshes.forEach(m => { m.isPickable = false; });
}

// Charge le décor (tavern) autour du plateau
async function loadHouse(scene: Scene): Promise<void> {
  if (scene.isDisposed) return;
  const result = await ImportMeshAsync("/models/tavern.glb", scene);
  const root = result.meshes[0];
  root.position = new Vector3(15, -9.8, 7);
  root.scaling.scaleInPlace(0.07);
}

// Engine = lien entre BabylonJS et le <canvas> HTML
// Scene  = le "monde" 3D qui contient tous les objets
function createEngineAndScene(canvas: HTMLCanvasElement): { engine: Engine; scene: Scene } {
  const engine = new Engine(canvas, true);
  const scene = new Scene(engine);
  return { engine, scene };
}

// --- Caméra et lumière ---
function setupCamera(scene: Scene, canvas: HTMLCanvasElement, playerIsWhite: boolean): () => void {
  const light = new HemisphericLight("light", new Vector3(1, 1, 1), scene);
  light.intensity = 1.1;
  const startAlpha = playerIsWhite ? 3 * Math.PI / 2 : Math.PI / 2;
  const camera = new ArcRotateCamera("cam", startAlpha, 0.66, 11, new Vector3(4.5, 0, 4.5), scene);
  camera.wheelPrecision = 100;
  camera.upperBetaLimit = Math.PI / 2;
  camera.lowerRadiusLimit = 7;
  camera.upperRadiusLimit = 20;
  camera.attachControl(canvas, true);
  (camera.inputs.attached["pointers"] as ArcRotateCameraPointersInput).buttons = [0];
  return () => {
    const targetAlpha = startAlpha;
    let diff = (camera.alpha - targetAlpha) % (2 * Math.PI);
    if (diff >  Math.PI) diff -= 2 * Math.PI;
    if (diff < -Math.PI) diff += 2 * Math.PI;
    Animation.CreateAndStartAnimation("camA", camera, "alpha",  60, 20, targetAlpha + diff, targetAlpha, Animation.ANIMATIONLOOPMODE_CONSTANT);
    Animation.CreateAndStartAnimation("camB", camera, "beta",   60, 20, camera.beta,        0.66,        Animation.ANIMATIONLOOPMODE_CONSTANT);
    Animation.CreateAndStartAnimation("camR", camera, "radius", 60, 20, camera.radius,      11,          Animation.ANIMATIONLOOPMODE_CONSTANT);
  };
}

// Gere les deux clics joueur : 1er clic = selection piece, 2eme clic = arrivee
function setupClickDispatcher(
  canvas: HTMLCanvasElement,
  scene: Scene,
  pieceMap: Map<string, Mesh>,
  enabled: { value: boolean }
): () => void {
  let from: string = "";
  let hlRing: Mesh | null = null;
  let hlTile: Mesh | null = null;
  let hlTileOrigMat: StandardMaterial | null = null;

  const clearHighlight = () => {
    if (hlRing) { hlRing.dispose(); hlRing = null; }
    if (hlTile && hlTileOrigMat) {
      (hlTile.material as StandardMaterial)?.dispose();
      hlTile.material = hlTileOrigMat;
      hlTile = null;
      hlTileOrigMat = null;
    }
  };

  const setHighlight = (root: Mesh, sq: string) => {
    clearHighlight();
    const diameter = root.metadata?.type === "K" ? 0.9 : 0.75;
    const ring = MeshBuilder.CreateTorus("hl_ring", { diameter, thickness: 0.05, tessellation: 40 }, scene);
    ring.position = new Vector3(root.position.x, 0.12, root.position.z);
    ring.isPickable = false;
    const ringMat = new StandardMaterial("hl_ringMat", scene);
    ringMat.emissiveColor = Color3.White();
    ringMat.disableLighting = true;
    ring.material = ringMat;
    hlRing = ring;
    const tile = scene.getMeshByName(`tile_${sq[1]}_${sq.charCodeAt(0) - 96}`) as Mesh | null;
    if (tile && tile.material instanceof StandardMaterial) {
      hlTileOrigMat = tile.material;
      const cloned = tile.material.clone("tileHl") as StandardMaterial;
      cloned.diffuseColor = Color3.Lerp(hlTileOrigMat.diffuseColor, new Color3(0.75, 0.75, 0.75), 0.3);
      cloned.emissiveColor = new Color3(0.05, 0.05, 0.05);
      tile.material = cloned;
      hlTile = tile;
    }
  };

  return setupClickHandler(canvas, scene, (pos, isPiece) => {
    if (!enabled.value) return;
    const file = String.fromCharCode(96 + pos[0]); // 1->a
    const rank = pos[1];
    const sq = `${file}${rank}`;

    if (!from) {
      if (!isPiece) return; // premier clic doit etre sur une piece
      from = sq;
      const mesh = pieceMap.get(sq);
      if (mesh) setHighlight(mesh, sq);
    } else {
      if (sq === from) {
        clearHighlight();
        from = "";
        return;
      }
      const clickedMesh = pieceMap.get(sq);
      const fromMesh = pieceMap.get(from);
      if (clickedMesh && fromMesh?.metadata?.isWhite === clickedMesh.metadata?.isWhite) {
        if (isPiece) { from = sq; setHighlight(clickedMesh, sq); }
        return;
      }
      clearHighlight();
      applyMove(from, sq, pieceMap, scene);
      window.dispatchEvent(new CustomEvent("chess-move", { detail: { from, to: sq } }));
      from = "";
    }
  });
}

export async function triggerCheckmate(loserIsWhite: boolean, pieceMap: Map<string, Mesh>, scene: Scene): Promise<void> {
  const cam = scene.activeCamera as ArcRotateCamera;
  const center = new Vector3(4.5, 0, 4.5);

  if (cam) {
    Animation.CreateAndStartAnimation("cin_ty",   cam, "target.y", 60, 10, cam.target.y, 8,                        Animation.ANIMATIONLOOPMODE_CONSTANT);
    Animation.CreateAndStartAnimation("cin_spin", cam, "alpha",    60, 35, cam.alpha,   cam.alpha + Math.PI * 2,    Animation.ANIMATIONLOOPMODE_CONSTANT);
  }

  const winnerKing = [...pieceMap.values()].find(m => m.metadata?.isWhite !== loserIsWhite && m.metadata?.type === "K");
  const toDispose = [...pieceMap.entries()].filter(([, m]) => m !== winnerKing);
  toDispose.forEach(([sq, m]) => { m.dispose(); pieceMap.delete(sq); });

  if (winnerKing)
    winnerKing.position = new Vector3(center.x, winnerKing.position.y, center.z + 0.7);

  const { s } = PIECE_SCALES["K"];
  const res = await ImportMeshAsync(PIECE_MODELS["K"], scene);
  const fallenKing = res.meshes[0] as Mesh;
  fallenKing.scaling = new Vector3(s, s, s);
  fallenKing.position = new Vector3(center.x + 0.3, 0.22, center.z - 0.6);
  fallenKing.rotation = new Vector3(0, 0, 0);
  fallenKing.isPickable = false;
  const mat = new StandardMaterial("fallenKingMat", scene);
  mat.diffuseColor = loserIsWhite ? new Color3(0.9, 0.9, 0.9) : new Color3(0.4, 0.4, 0.4);
  mat.specularColor = Color3.Black();
  res.meshes.forEach(m => { m.material = mat; });

  await new Promise<void>(r => setTimeout(r, 400));
  let targetAlpha = 2 * Math.PI / 2;
  let alphaDiff = targetAlpha - (cam?.alpha ?? 0);
  while (alphaDiff >  Math.PI) alphaDiff -= 2 * Math.PI;
  while (alphaDiff < -Math.PI) alphaDiff += 2 * Math.PI;
  targetAlpha = (cam?.alpha ?? 0) + alphaDiff;
  if (cam) {
    Animation.CreateAndStartAnimation("cin_target", cam, "target", 60, 80, cam.target.clone(), center,      Animation.ANIMATIONLOOPMODE_CONSTANT);
    Animation.CreateAndStartAnimation("cin_r",      cam, "radius", 60, 80, cam.radius,         5,           Animation.ANIMATIONLOOPMODE_CONSTANT);
    Animation.CreateAndStartAnimation("cin_b",      cam, "beta",   60, 80, cam.beta,           0.68,        Animation.ANIMATIONLOOPMODE_CONSTANT);
    Animation.CreateAndStartAnimation("cin_a",      cam, "alpha",  60, 80, cam.alpha,          targetAlpha, Animation.ANIMATIONLOOPMODE_CONSTANT);
  }

  await new Promise<void>(r => setTimeout(r, 1200));

  const kf = (prop: string, keys: [number, number][]) => {
    const a = new Animation("fall", prop, 60, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CONSTANT);
    a.setKeys(keys.map(([frame, value]) => ({ frame, value })));
    return a;
  };
  fallenKing.animations = [
    kf("rotation.z", [[0,0],[8,0.06],[20,0.65],[26,0.82],[30,0.74],[35,0.78]]),
    kf("rotation.x", [[0,0],[8,0.05],[20,0.75],[26,1.05],[30,0.92],[35,0.98]]),
    kf("position.y", [[0,0.22],[13,0.30],[26,0.07],[30,0.12],[35,0.05]]),
  ];
  scene.beginAnimation(fallenKing, 0, 35, false);

  await new Promise<void>(r => setTimeout(r, 700));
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
  scene: Scene;
  setEnabled: (v: boolean) => void;
  resetCamera: () => void;
  promotePawn: (sq: string, pieceCode: string) => Promise<void>;
  cleanup: () => void;
};

// Boucle principale
export async function initChess(canvas: HTMLCanvasElement, playerIsWhite: boolean): Promise<ChessInit> {
  const { engine, scene } = createEngineAndScene(canvas);
  const resetCamera = setupCamera(scene, canvas, playerIsWhite);
  createBoard(scene);
  const pieceMap = await createPieces(scene);
  if (!scene.isDisposed) await loadHouse(scene);
  if (!scene.isDisposed) await loadChessBoard(scene);

  const enabled = { value: true };
  const cleanupMove = setupClickDispatcher(canvas, scene, pieceMap, enabled);
  const cleanupRender = setupRenderLoop(engine, scene);

  const promotePawn = async (sq: string, pieceCode: string): Promise<void> => {
    pieceMap.get(sq)?.dispose();
    pieceMap.delete(sq);
    const { root, yOffset } = await loadPiece(sq, pieceCode, scene);
    root.position = new Vector3(sq.charCodeAt(0) - 96, yOffset, parseInt(sq[1]));
    pieceMap.set(sq, root);
  };

  return {
    pieceMap,
    scene,
    setEnabled: (v: boolean) => { enabled.value = v; },
    resetCamera,
    promotePawn,
    cleanup: () => {
      cleanupMove();
      cleanupRender();
      scene.dispose();
      engine.dispose();
    },
  };
}
