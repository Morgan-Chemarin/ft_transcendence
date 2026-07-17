import { useEffect, useRef, useState } from "react";
import { useSocket } from "../context/SocketContext";
import { initChess, applyMove, createRing } from "./chessScene";
import { triggerCheckmate } from "./checkmateScene";
import type { ChessInit } from "./chessScene";
import type { WorkerRequest, WorkerResponse } from "../webworker/types";
import ChessWorker from "../webworker/chess.worker?worker";
import type { Mesh } from "@babylonjs/core";
import { Color3, StandardMaterial } from "@babylonjs/core";

// Below this width the game runs in the flat 2D view
// at or above it, the 3D view
const IN_2D = () => window.innerWidth < 1900;

const DEBUG = import.meta.env.DEV;
const stamp = () => {
  const d = new Date();
  return (
    d.toTimeString().slice(0, 8) +
    "." +
    String(d.getMilliseconds()).padStart(3, "0")
  );
};
const dlog = (...a: unknown[]) => {
  if (DEBUG) console.log("%c[game]", "color:#0ea5e9", stamp(), ...a);
};

const CASTLE_ROOK: Record<string, { from: string; to: string }> = {
  e1g1: { from: "h1", to: "f1" },
  e1c1: { from: "a1", to: "d1" },
  e8g8: { from: "h8", to: "f8" },
  e8c8: { from: "a8", to: "d8" },
};

const INIT_BOARD: Record<string, string> = {
  a1: "R",
  b1: "N",
  c1: "B",
  d1: "Q",
  e1: "K",
  f1: "B",
  g1: "N",
  h1: "R",
  a2: "P",
  b2: "P",
  c2: "P",
  d2: "P",
  e2: "P",
  f2: "P",
  g2: "P",
  h2: "P",
  a7: "p",
  b7: "p",
  c7: "p",
  d7: "p",
  e7: "p",
  f7: "p",
  g7: "p",
  h7: "p",
  a8: "r",
  b8: "n",
  c8: "b",
  d8: "q",
  e8: "k",
  f8: "b",
  g8: "n",
  h8: "r",
};

const HINT_MAX_DEPTH = 12;
const HINT_STEP_BUDGET_MS = 1500;
const BOT_MIN_THINK_MS = 1200;

export type Difficulty = "veryEasy" | "easy" | "medium" | "hard";

const DIFFICULTY: Record<
  Difficulty,
  { maxDepth: number; maxBudgetMs: number; randomProb: number }
> = {
  veryEasy: { maxDepth: 1, maxBudgetMs: 0, randomProb: 0.6 },
  easy: { maxDepth: 2, maxBudgetMs: 2000, randomProb: 0.2 },
  medium: { maxDepth: 5, maxBudgetMs: 5000, randomProb: 0 },
  hard: { maxDepth: 10, maxBudgetMs: 15000, randomProb: 0 },
};

type Clock = { selfMs: number; oppMs: number; incMs: number };

function currentClock(): Clock | null {
  return null;
}

const MOVES_TO_GO = 30;

function computeBudgetMs(clock: Clock | null, maxBudgetMs: number): number {
  if (!clock) return maxBudgetMs;
  const budget = clock.selfMs / MOVES_TO_GO + clock.incMs * 0.8;
  const clamped = Math.max(200, Math.min(budget, clock.selfMs * 0.5));
  return maxBudgetMs > 0 ? Math.min(clamped, maxBudgetMs) : clamped;
}

function boardToFen(
  board: Record<string, string>,
  turn: string,
  castling: string,
  enPassant: string,
  halfmove: number,
  fullmove: number,
): string {
  let fen = "";
  for (let rank = 8; rank >= 1; rank--) {
    let empty = 0;
    for (const file of "abcdefgh") {
      const piece = board[`${file}${rank}`];
      if (piece) {
        if (empty) {
          fen += empty;
          empty = 0;
        }
        fen += piece;
      } else {
        empty++;
      }
    }
    if (empty) fen += empty;
    if (rank > 1) fen += "/";
  }
  return `${fen} ${turn} ${castling} ${enPassant} ${halfmove} ${fullmove}`;
}

// Parse a FEN placement field into the { square: pieceCode } map boardRef uses.
function fenToBoard(fen: string): Record<string, string> {
  const board: Record<string, string> = {};
  const rows = fen.split(" ")[0].split("/");
  const files = "abcdefgh";
  for (let r = 0; r < 8; r++) {
    const rank = 8 - r;
    let file = 0;
    for (const ch of rows[r]) {
      if (ch >= "1" && ch <= "9") file += parseInt(ch, 10);
      else board[`${files[file++]}${rank}`] = ch;
    }
  }
  return board;
}

export type GameConfig =
  | { mode: "bot" }
  | { mode: "pvp"; gameId: number; playerIsWhite: boolean; myUserId: number };

export function useChessGame(config: GameConfig = { mode: "bot" }) {
  // Backend is the arbiter: moves are validated server-side over the socket,
  // and only applied on the board when `board_update` confirms them.
  const isPvp = config.mode === "pvp";
  const { socket } = useSocket();
  const socketRef = useRef(socket);
  useEffect(() => {
    socketRef.current = socket;
  }, [socket]);
  // Id of the TEMPORARY backend game (deleted when the game ends / we leave).
  const gameIdRef = useRef<number | null>(null);
  const gameOverRef = useRef(false);
  // A pawn promotion picked by the player is resolved before sending the move.
  const pendingPromoRef = useRef<{ from: string; to: string } | null>(null);
  // A reconnect payload that arrived before the scene finished loading (F5);
  const pendingReconnectRef = useRef<{
    gameId: number;
    fen: string;
    moves?: string[];
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const workerRef = useRef<InstanceType<typeof ChessWorker> | null>(null);
  const chessInitRef = useRef<ChessInit | null>(null);
  const boardRef = useRef<Record<string, string>>({ ...INIT_BOARD });
  const halfmoveRef = useRef(0);
  const fullmoveRef = useRef(1);
  const castlingRef = useRef("KQkq");
  const enPassantRef = useRef("-");
  const hintRef = useRef<Mesh[]>([]);
  const checkRef = useRef<Mesh | null>(null);
  const checkTintRef = useRef<
    { mat: StandardMaterial; emissive: Color3 }[] | null
  >(null);
  // Latest best move streamed by the background hint search (deepest so far).
  const currentHintRef = useRef<{ from: string; to: string } | null>(null);
  const hintShownRef = useRef(false);
  const hintAutoRef = useRef(false);
  const hintIdRef = useRef(0);
  const difficultyRef = useRef<Difficulty>("medium");
  const botMoveStartRef = useRef(0);
  const [botThinking, setBotThinking] = useState(false);
  const [hintPending, setHintPending] = useState(false);
  const [hintShown, setHintShown] = useState(false);
  const [cameraMoved, setCameraMoved] = useState(false);
  const [promotionPending, setPromotionPending] = useState<{
    sq: string;
    isWhite: boolean;
  } | null>(null);
  const [gameOver, setGameOver] = useState<string | null>(null);
  const [checkmatePending, setCheckmatePending] = useState<{
    loserIsWhite: boolean;
    result: string;
  } | null>(null);
  const [gameEnding, setGameEnding] = useState(false);
  // Connection stage: our scene finished loading, the opponent reported theirs
  // (PvP only), and the match was cancelled before it ever started.
  const [sceneReady, setSceneReady] = useState(false);
  const [opponentReady, setOpponentReady] = useState(false);
  const [opponentGone, setOpponentGone] = useState(false);
  const [gameCancelled, setGameCancelled] = useState<string | null>(null);
  // Absolute epoch ms, not a tick counter: a countdown that survives a stalled
  // tab or a slow frame without drifting away from the server's own timer.
  const [stageDeadline, setStageDeadline] = useState<number | null>(null);
  const [stageSecsLeft, setStageSecsLeft] = useState<number | null>(null);
  // What the opponent's grace period ends in: a forfeit only once both players
  // have moved, a plain cancel before that. The server decides, we just report.
  const [disconnectOutcome, setDisconnectOutcome] = useState<
    "cancel" | "forfeit" | null
  >(null);
  const [playerIsWhite, setPlayerIsWhite] = useState<boolean | null>(
    config.mode === "pvp" ? config.playerIsWhite : null,
  );
  const [difficulty, setDifficultyState] = useState<Difficulty | null>(null);
  // PvP: an incoming draw offer from the opponent (show accept/decline), and
  // whether we have a draw offer of our own pending. `notice` is a transient
  const [incomingDrawOffer, setIncomingDrawOffer] = useState(false);
  const [drawOfferSent, setDrawOfferSent] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const flashNotice = (msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3000);
  };

  const chooseDifficulty = (d: Difficulty) => {
    difficultyRef.current = d;
    setDifficultyState(d);
  };

  const clearHintHighlight = () => {
    for (const ring of hintRef.current) ring.dispose();
    hintRef.current = [];
  };

  const highlightHint = (from: string, to: string) => {
    if (!chessInitRef.current) return;
    clearHintHighlight();
    const { scene } = chessInitRef.current;
    hintRef.current.push(
      createRing(`hint_ring_${from}`, from, [0.3, 0.5, 0.9], scene, 0.9),
    );
    hintRef.current.push(
      createRing(`hint_ring_${to}`, to, [0.3, 0.8, 0.4], scene),
    );
  };

  const clearCheckHighlight = () => {
    checkRef.current?.dispose();
    checkRef.current = null;
    if (checkTintRef.current) {
      for (const { mat, emissive } of checkTintRef.current)
        mat.emissiveColor = emissive;
      checkTintRef.current = null;
    }
  };

  // Mark the king of the given colour (the side left in check / mated) as in danger:
  // a red ring in 2D (the 3D king is hidden there), a red tint on the piece in 3D.
  const showCheckedKing = (isWhite: boolean) => {
    const ci = chessInitRef.current;
    if (!ci) return;
    clearCheckHighlight();
    const kingCode = isWhite ? "K" : "k";
    const kingSq = Object.keys(boardRef.current).find(
      (sq) => boardRef.current[sq] === kingCode,
    );
    if (!kingSq) return;
    if (IN_2D()) {
      checkRef.current = createRing(
        `check_ring_${kingSq}`,
        kingSq,
        [0.9, 0, 0],
        ci.scene,
        0.9,
      );
      return;
    }
    const king = ci.pieceMap.get(kingSq);
    if (!king) return;
    const RED = new Color3(0.6, 0, 0);
    const saved: { mat: StandardMaterial; emissive: Color3 }[] = [];
    const seen = new Set<StandardMaterial>();
    for (const m of [king, ...king.getChildMeshes(false)]) {
      const mat = m.material;
      if (mat instanceof StandardMaterial && !seen.has(mat)) {
        seen.add(mat);
        saved.push({ mat, emissive: mat.emissiveColor.clone() });
        mat.emissiveColor = RED;
      }
    }
    checkTintRef.current = saved;
  };

  const toggleHint = () => {
    const next = !hintAutoRef.current;
    hintAutoRef.current = next;
    setHintShown(next);
    hintShownRef.current = next;
    if (next) {
      if (currentHintRef.current) {
        setHintPending(false);
        highlightHint(currentHintRef.current.from, currentHintRef.current.to);
      } else {
        setHintPending(true);
      }
    } else {
      clearHintHighlight();
      setHintPending(false);
    }
  };

  const sendHintRequest = () => {
    if (!workerRef.current || playerIsWhite === null) return;
    currentHintRef.current = null;
    hintShownRef.current = hintAutoRef.current;
    const id = ++hintIdRef.current;
    const playerColor = playerIsWhite ? "w" : "b";
    const fen = boardToFen(
      boardRef.current,
      playerColor,
      castlingRef.current,
      enPassantRef.current,
      halfmoveRef.current,
      fullmoveRef.current,
    );
    dlog(`→ hint request (${playerColor} to move)`);
    workerRef.current.postMessage({
      type: "hint",
      fen,
      maxDepth: HINT_MAX_DEPTH,
      stepBudgetMs: HINT_STEP_BUDGET_MS,
      id,
    } satisfies WorkerRequest);
  };

  const resetHintState = () => {
    clearHintHighlight();
    currentHintRef.current = null;
    hintShownRef.current = false;
    hintIdRef.current++;
    setHintPending(false);
  };

  const requestBotMove = (botColor: string) => {
    const fen = boardToFen(
      boardRef.current,
      botColor,
      castlingRef.current,
      enPassantRef.current,
      halfmoveRef.current,
      fullmoveRef.current,
    );
    const preset = DIFFICULTY[difficultyRef.current];
    const budgetMs = computeBudgetMs(currentClock(), preset.maxBudgetMs);
    botMoveStartRef.current = Date.now();
    setBotThinking(true);
    chessInitRef.current?.setEnabled(false);
    dlog(
      `→ move request depth≤${preset.maxDepth} budget=${budgetMs === 0 ? "default(10s)" : budgetMs + "ms"} (${botColor} to move)`,
    );
    workerRef.current?.postMessage({
      type: "move",
      fen,
      budgetMs,
      maxDepth: preset.maxDepth,
      randomProb: preset.randomProb,
    } satisfies WorkerRequest);
  };

  const finishCheckmate = (result: string) => {
    chessInitRef.current?.setEnabled(false);
    setGameEnding(true);
    setTimeout(() => {
      if (chessInitRef.current && !chessInitRef.current.scene.isDisposed)
        setGameOver(result);
    }, 700);
  };

  const revealCheckmateButton = (loserIsWhite: boolean, result: string) => {
    chessInitRef.current?.setEnabled(false);
    setGameEnding(true);
    setTimeout(() => {
      if (chessInitRef.current && !chessInitRef.current.scene.isDisposed)
        setCheckmatePending({ loserIsWhite, result });
    }, 600);
  };

  const playCheckmate = () => {
    if (!checkmatePending || !chessInitRef.current) return;
    const { loserIsWhite, result } = checkmatePending;
    setCheckmatePending(null);
    triggerCheckmate(
      loserIsWhite,
      chessInitRef.current.pieceMap,
      chessInitRef.current.scene,
    ).then(() => setGameOver(result));
  };

  useEffect(() => {
    if (playerIsWhite === null) return;
    // On a reload (F5) the socket is created after this component mounts.
    if (!socket) return;
    socketRef.current = socket;
    const isWhite = playerIsWhite;
    const botColor = isWhite ? "b" : "w";
    const myUserId = config.mode === "pvp" ? config.myUserId : -1;
    gameOverRef.current = false;
    workerRef.current = isPvp ? null : new ChessWorker();

    if (workerRef.current)
      workerRef.current.onmessage = (e: MessageEvent<WorkerResponse>) => {
        const msg = e.data;

        if (msg.type === "hint") {
          if (msg.id !== hintIdRef.current) return; // stale result from a superseded hint
          if (!msg.move || msg.move.length < 4) return;
          currentHintRef.current = {
            from: msg.move.slice(0, 2),
            to: msg.move.slice(2, 4),
          };
          if (hintShownRef.current) {
            setHintPending(false);
            highlightHint(
              currentHintRef.current.from,
              currentHintRef.current.to,
            );
          }
          return;
        }

        // msg.type === "move": the bot's move is ready. Send it to the backend for
        // validation + persistence; it is applied when board_update comes back.
        const move = msg.move;
        resetHintState();
        if (!move || move.length < 4) {
          setBotThinking(false);
          return;
        }
        if (msg.random) dlog(`bot played a random move: ${move}`);
        const uci = move.slice(0, 4) + (move[4] ? move[4].toLowerCase() : "");
        // Keep a minimum "thinking" time so the bot never plays instantly.
        const wait = Math.max(
          0,
          BOT_MIN_THINK_MS - (Date.now() - botMoveStartRef.current),
        );
        window.setTimeout(() => {
          setBotThinking(false);
          if (
            gameOverRef.current ||
            gameIdRef.current === null ||
            !socketRef.current
          )
            return;
          socketRef.current.emit("move.play", {
            gameId: gameIdRef.current,
            uci,
          });
        }, wait);
      };

    const endBotGame = () => {
      if (!isPvp && gameIdRef.current !== null) {
        socketRef.current?.emit("game.end", { gameId: gameIdRef.current });
        gameIdRef.current = null;
      }
    };

    // --- Decide what happens once a move has been applied ---
    const handleAfterMove = (fen: string, status: string) => {
      clearCheckHighlight();
      if (status === "mate") {
        gameOverRef.current = true;
        endBotGame();
        const loserIsWhite = fen.split(" ")[1] === "w";
        const result = loserIsWhite ? "Black wins!" : "White wins!";
        showCheckedKing(loserIsWhite);
        if (IN_2D())
          finishCheckmate(result); // 2D: message, no animation
        else revealCheckmateButton(loserIsWhite, result); // 3D: banner + animation
        return;
      }
      if (status === "stalemate" || status === "draw") {
        gameOverRef.current = true;
        endBotGame();
        setGameOver("Draw!");
        return;
      }
      if (status === "check") {
        // The side to move (per the FEN) is the one left in check.
        showCheckedKing(fen.split(" ")[1] === "w");
      }
      if (isPvp) {
        // opponent's move will arrive as another broadcast board_update.
        chessInitRef.current?.setEnabled(
          fen.split(" ")[1] === (isWhite ? "w" : "b"),
        );
        return;
      }
      if (fen.split(" ")[1] === botColor) {
        requestBotMove(botColor); // we just played -> bot answers
      } else {
        chessInitRef.current?.setEnabled(true); // bot just played -> your turn
        sendHintRequest();
      }
    };

    // --- Apply a move the backend has just confirmed (source of truth) ---
    const applyConfirmedMove = (uci: string, fen: string, status: string) => {
      const ci = chessInitRef.current;
      if (!ci) return;
      resetHintState();
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promoLetter = uci.length > 4 ? uci[4] : undefined;
      const piece = boardRef.current[from];
      if (!piece) return;
      const promo = promoLetter
        ? piece === piece.toUpperCase()
          ? promoLetter.toUpperCase()
          : promoLetter.toLowerCase()
        : undefined;

      const isEnPassant =
        piece.toUpperCase() === "P" &&
        from[0] !== to[0] &&
        !boardRef.current[to];
      if (isEnPassant) {
        const capturedSq = `${to[0]}${from[1]}`;
        delete boardRef.current[capturedSq];
        ci.pieceMap.get(capturedSq)?.dispose();
        ci.pieceMap.delete(capturedSq);
      }

      boardRef.current[to] = promo ?? piece;
      delete boardRef.current[from];
      applyMove(from, to, ci.pieceMap, ci.scene);

      const castle = CASTLE_ROOK[`${from}${to}`];
      if (castle) {
        boardRef.current[castle.to] = boardRef.current[castle.from];
        delete boardRef.current[castle.from];
        applyMove(castle.from, castle.to, ci.pieceMap, ci.scene);
      }

      // Re-sync clocks / castling / en passant from the authoritative FEN.
      const parts = fen.split(" ");
      if (parts.length === 6) {
        castlingRef.current = parts[2];
        enPassantRef.current = parts[3];
        halfmoveRef.current = parseInt(parts[4], 10) || 0;
        fullmoveRef.current = parseInt(parts[5], 10) || 1;
      }

      void (async () => {
        if (promo) await ci.promotePawn(to, promo);
        if (ci.scene.isDisposed) return;
        ci.syncSprites();
        handleAfterMove(fen, status);
      })();
    };

    // Player clicked a destination: only send the attempt; the piece is not moved
    // until board_update confirms it is legal.
    const onChessMove = (e: Event) => {
      if (gameOverRef.current) return;
      const { from, to } = (e as CustomEvent<{ from: string; to: string }>)
        .detail;
      const piece = boardRef.current[from];
      if (!piece || gameIdRef.current === null || !socketRef.current) return;

      const isPromotion =
        (piece === "P" && to[1] === "8") || (piece === "p" && to[1] === "1");
      if (isPromotion) {
        pendingPromoRef.current = { from, to };
        chessInitRef.current?.setEnabled(false);
        setPromotionPending({ sq: to, isWhite: piece === "P" });
        return;
      }

      chessInitRef.current?.setEnabled(false); // lock input until confirmed
      socketRef.current.emit("move.play", {
        gameId: gameIdRef.current,
        uci: `${from}${to}`,
      });
    };
    window.addEventListener("chess-move", onChessMove as EventListener);

    // --- Backend events (arbiter) ---
    const onBoardUpdate = (r: { fen: string; uci: string; status: string }) => {
      applyConfirmedMove(r.uci, r.fen, r.status);
    };
    const onMoveRejected = (r: { reason: string }) => {
      dlog(`move rejected: ${r.reason}`);
      setBotThinking(false);
      if (!gameOverRef.current) chessInitRef.current?.setEnabled(true);
    };
    const onGameCreated = (r: { gameId: number }) => {
      gameIdRef.current = r.gameId;
      if (isWhite) sendHintRequest();
      else requestBotMove("w");
    };
    // Online-only: the backend ends the game (resign, timeout, forfeit…).
    const onGameOver = (r: { reason?: string; winnerId?: number | null }) => {
      if (gameOverRef.current) return;
      gameOverRef.current = true;
      chessInitRef.current?.setEnabled(false);
      setIncomingDrawOffer(false);
      setDrawOfferSent(false);
      const iWon = r?.winnerId != null && r.winnerId === myUserId;
      let msg: string;
      if (r?.reason === "draw") msg = "Draw!";
      else if (r?.reason === "opponent_disconnected_timeout")
        msg = "Opponent left — you win!";
      else if (r?.reason === "resign")
        msg = iWon ? "Opponent resigned — you win!" : "You resigned";
      else if (r?.reason === "timeout")
        msg = iWon ? "You win on time!" : "You lost on time";
      // Refreshed onto a game that had already ended: the row keeps the outcome
      // but not how it was reached, so this is as precise as we can be.
      else if (r?.reason === "game_finished")
        msg = iWon ? "You win!" : "You lost";
      else msg = "Game over";
      setGameOver(msg);
    };
    // PvP draw negotiation.
    const onDrawOffered = () => {
      if (!gameOverRef.current) setIncomingDrawOffer(true);
    };
    const onDrawDeclined = () => {
      setDrawOfferSent(false);
      flashNotice("Draw declined");
    };
    // F5 / reload: the backend re-sends the live game state so we can rebuild the
    // board to the current position instead of restarting from scratch.
    type ReconnectData = {
      gameId: number;
      fen: string;
      moves?: string[];
      inConnectionStage?: boolean;
      readyMsLeft?: number | null;
    };
    const applyReconnect = (r: ReconnectData) => {
      const ci = chessInitRef.current;
      if (!ci || ci.scene.isDisposed) return;
      gameIdRef.current = r.gameId;
      gameOverRef.current = false;
      const parts = r.fen.split(" ");
      const myTurn = parts[1] === (isWhite ? "w" : "b");
      if (!r.moves || r.moves.length === 0) {
        ci.setEnabled(myTurn);
        return;
      }
      boardRef.current = fenToBoard(r.fen);
      if (parts.length >= 6) {
        castlingRef.current = parts[2];
        enPassantRef.current = parts[3];
        halfmoveRef.current = parseInt(parts[4], 10) || 0;
        fullmoveRef.current = parseInt(parts[5], 10) || 1;
      }
      void ci.rebuildFromBoard(boardRef.current).then(() => {
        if (!ci.scene.isDisposed) ci.setEnabled(myTurn);
      });
    };
    const onGameReconnected = (r: ReconnectData) => {
      // On an F5 mid-game the stage is already closed server-side and game_ready
      // will never come again: unblock the overlay from the payload itself.
      if (r.inConnectionStage === false) setOpponentReady(true);
      // The stage deadline runs from game_start, so only the server knows how
      // much of it is actually left by the time our scene is up.
      else if (r.readyMsLeft != null) setStageDeadline(Date.now() + r.readyMsLeft);
      if (!chessInitRef.current || chessInitRef.current.scene.isDisposed) {
        pendingReconnectRef.current = r;
        return;
      }
      applyReconnect(r);
    };
    const onGameReady = () => {
      setOpponentReady(true);
      setStageDeadline(null);
    };
    const onOpponentDisconnected = (data: {
      timeout?: number;
      outcome?: "cancel" | "forfeit";
    }) => {
      setOpponentGone(true);
      setDisconnectOutcome(data?.outcome ?? "forfeit");
      // The server arms its timer as it emits, so counting from now is as
      // accurate as the round-trip.
      setStageDeadline(Date.now() + (data?.timeout ?? 30) * 1000);
    };
    const onOpponentReconnected = () => {
      setOpponentGone(false);
      setDisconnectOutcome(null);
      setStageDeadline(null);
    };
    const onGameCancelled = (data: { reason: string }) => {
      setGameCancelled(data.reason);
      setStageDeadline(null);
    };
    socketRef.current?.on("board_update", onBoardUpdate);
    socketRef.current?.on("move_rejected", onMoveRejected);
    if (isPvp) {
      socketRef.current?.on("game_over", onGameOver);
      socketRef.current?.on("game_reconnected", onGameReconnected);
      socketRef.current?.on("draw_offered", onDrawOffered);
      socketRef.current?.on("draw_declined", onDrawDeclined);
      socketRef.current?.on("game_ready", onGameReady);
      socketRef.current?.on("game_cancelled", onGameCancelled);
      socketRef.current?.on("opponent_disconnected", onOpponentDisconnected);
      socketRef.current?.on("opponent_reconnected", onOpponentReconnected);
    } else {
      socketRef.current?.on("game_created", onGameCreated);
    }

    if (!canvasRef.current) return;
    let cancelled = false;
    let dragging = false;
    const canvas = canvasRef.current;
    const onDown = () => {
      dragging = true;
    };
    // The 2D view (< 1920px) locks the camera, so never offer "Recenter" there.
    const cameraIsFree = () => window.innerWidth >= 1900;
    const onMove = () => {
      if (dragging && cameraIsFree()) setCameraMoved(true);
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = () => {
      if (cameraIsFree()) setCameraMoved(true);
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("wheel", onWheel);

    const startId = requestAnimationFrame(async () => {
      const init = await initChess(canvas, isWhite);
      if (cancelled) {
        init.cleanup();
        return;
      }
      chessInitRef.current = init;
      setSceneReady(true);
      if (config.mode === "pvp") {
        // Game already exists: join it by id. White has the first move.
        gameIdRef.current = config.gameId;
        init.setEnabled(isWhite);
        // Scene loaded: this is the "ready" signal of the connection stage. Sent
        // before game.sync so the sync answer reports a coherent stage state.
        socketRef.current?.emit("game.ready", { gameId: config.gameId });
        if (pendingReconnectRef.current) {
          // A reconnect payload arrived while the scene was still loading (F5).
          applyReconnect(pendingReconnectRef.current);
          pendingReconnectRef.current = null;
        } else {
          // Otherwise ask the backend for the live state (deterministic sync).
          socketRef.current?.emit("game.sync", { gameId: config.gameId });
        }
      } else {
        // Create the temporary backend game; onGameCreated then starts play.
        socketRef.current?.emit("game.create");
      }
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(startId);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("wheel", onWheel);
      clearHintHighlight();
      clearCheckHighlight();
      chessInitRef.current?.cleanup();
      chessInitRef.current = null;
      window.removeEventListener("chess-move", onChessMove as EventListener);
      socketRef.current?.off("board_update", onBoardUpdate);
      socketRef.current?.off("move_rejected", onMoveRejected);
      socketRef.current?.off("game_created", onGameCreated);
      socketRef.current?.off("game_over", onGameOver);
      socketRef.current?.off("game_reconnected", onGameReconnected);
      socketRef.current?.off("draw_offered", onDrawOffered);
      socketRef.current?.off("draw_declined", onDrawDeclined);
      socketRef.current?.off("game_ready", onGameReady);
      socketRef.current?.off("game_cancelled", onGameCancelled);
      socketRef.current?.off("opponent_disconnected", onOpponentDisconnected);
      socketRef.current?.off("opponent_reconnected", onOpponentReconnected);
      // Delete the temporary BOT game if it is still running when we leave.
      if (!isPvp && gameIdRef.current !== null && !gameOverRef.current) {
        socketRef.current?.emit("game.end", { gameId: gameIdRef.current });
        gameIdRef.current = null;
      }
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, [playerIsWhite, socket]);

  const onPromotionChoose = (pieceCode: string) => {
    const pend = pendingPromoRef.current;
    if (!pend || gameIdRef.current === null || !socketRef.current) return;
    setPromotionPending(null);
    pendingPromoRef.current = null;
    resetHintState();
    // Send the promotion move; it is applied on board_update like any other.
    socketRef.current.emit("move.play", {
      gameId: gameIdRef.current,
      uci: `${pend.from}${pend.to}${pieceCode.toLowerCase()}`,
    });
  };

  const resetCamera = () => {
    chessInitRef.current?.resetCamera();
    setCameraMoved(false);
  };

  // --- PvP actions (no-ops outside a live online game) ---
  const resign = () => {
    if (!isPvp || gameOverRef.current || gameIdRef.current === null) return;
    socketRef.current?.emit("resign_game", { gameId: gameIdRef.current });
  };
  const offerDraw = () => {
    if (!isPvp || gameOverRef.current || gameIdRef.current === null) return;
    socketRef.current?.emit("offer_draw", { gameId: gameIdRef.current });
    setDrawOfferSent(true);
  };
  const respondDraw = (accept: boolean) => {
    if (gameIdRef.current === null) return;
    setIncomingDrawOffer(false);
    socketRef.current?.emit(accept ? "accept_draw" : "decline_draw", {
      gameId: gameIdRef.current,
    });
  };

  // Recompute from the deadline on every tick rather than decrementing, so a
  // throttled background tab resumes on the right number instead of lagging.
  useEffect(() => {
    if (stageDeadline === null) {
      setStageSecsLeft(null);
      return;
    }
    const tick = () =>
      setStageSecsLeft(Math.max(0, Math.ceil((stageDeadline - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [stageDeadline]);

  /*
    Connection stage shown to the player. Loading covers both modes (the GLB
    assets weigh ~24MB); the opponent states are PvP-only. A finished game never
    shows it: GameOverBanner takes over.
  */
  const connectionStage:
    | "loading"
    | "waiting_opponent"
    | "opponent_gone"
    | null =
    // In bot mode nothing loads until the difficulty and side banners are done.
    gameOver !== null || playerIsWhite === null
      ? null
      : !sceneReady
        ? "loading"
        : !isPvp
          ? null
          : !opponentReady
            ? "waiting_opponent"
            : opponentGone
              ? "opponent_gone"
              : null;

  // Waiting on a load can only ever end in a cancel; a drop mid-game depends on
  // whether both players had moved.
  const stageOutcome: "cancel" | "forfeit" | null =
    connectionStage === "waiting_opponent"
      ? "cancel"
      : connectionStage === "opponent_gone"
        ? disconnectOutcome
        : null;

  return {
    canvasRef,
    connectionStage,
    stageSecsLeft,
    stageOutcome,
    gameCancelled,
    botThinking,
    hintPending,
    cameraMoved,
    setCameraMoved,
    promotionPending,
    gameOver,
    checkmatePending,
    gameEnding,
    playCheckmate,
    playerIsWhite,
    setPlayerIsWhite,
    difficulty,
    chooseDifficulty,
    onPromotionChoose,
    resetCamera,
    hintShown,
    toggleHint,
    isPvp,
    resign,
    offerDraw,
    respondDraw,
    incomingDrawOffer,
    drawOfferSent,
    notice,
  };
}
