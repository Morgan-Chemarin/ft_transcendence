import { useEffect, useRef, useState } from "react";
import { initChess, applyMove, createRing } from "./chessScene";
import { triggerCheckmate } from "./checkmateScene";
import type { ChessInit } from "./chessScene";
import type { WorkerRequest, WorkerResponse } from "../webworker/types";
import ChessWorker from "../webworker/chess.worker?worker";
import type { Mesh } from "@babylonjs/core";

const CASTLE_ROOK: Record<string, { from: string; to: string }> = {
  e1g1: { from: "h1", to: "f1" },
  e1c1: { from: "a1", to: "d1" },
  e8g8: { from: "h8", to: "f8" },
  e8c8: { from: "a8", to: "d8" },
};

const INIT_BOARD: Record<string, string> = {
  a1: "R", b1: "N", c1: "B", d1: "Q", e1: "K", f1: "B", g1: "N", h1: "R",
  a2: "P", b2: "P", c2: "P", d2: "P", e2: "P", f2: "P", g2: "P", h2: "P",
  a7: "p", b7: "p", c7: "p", d7: "p", e7: "p", f7: "p", g7: "p", h7: "p",
  a8: "r", b8: "n", c8: "b", d8: "q", e8: "k", f8: "b", g8: "n", h8: "r",
};

const CASTLING_REMOVE: Record<string, string> = {
  e1: "KQ", e8: "kq", h1: "K", a1: "Q", h8: "k", a8: "q",
};

function checkKings(board: Record<string, string>): string | null {
  const pieces = Object.values(board);
  if (!pieces.includes("K")) return "Black wins!";
  if (!pieces.includes("k")) return "White wins!";
  return null;
}

function removeCastlingRights(current: string, from: string): string {
  const toRemove = CASTLING_REMOVE[from] ?? "";
  return current.split("").filter(c => !toRemove.includes(c)).join("") || "-";
}

function getEnPassant(piece: string, from: string, to: string): string {
  if (piece === "P" && from[1] === "2" && to[1] === "4") return `${from[0]}3`;
  if (piece === "p" && from[1] === "7" && to[1] === "5") return `${from[0]}6`;
  return "-";
}

function boardToFen(board: Record<string, string>, turn: string, castling: string, enPassant: string, halfmove: number, fullmove: number): string {
  let fen = "";
  for (let rank = 8; rank >= 1; rank--) {
    let empty = 0;
    for (const file of "abcdefgh") {
      const piece = board[`${file}${rank}`];
      if (piece) {
        if (empty) { fen += empty; empty = 0; }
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

export function useChessGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const workerRef = useRef<InstanceType<typeof ChessWorker> | null>(null);
  const hintWorkerRef = useRef<InstanceType<typeof ChessWorker> | null>(null);
  const chessInitRef = useRef<ChessInit | null>(null);
  const boardRef = useRef<Record<string, string>>({ ...INIT_BOARD });
  const halfmoveRef = useRef(0);
  const fullmoveRef = useRef(1);
  const castlingRef = useRef("KQkq");
  const enPassantRef = useRef("-");
  const hintRef = useRef<Mesh[]>([]);
  const hintCacheRef = useRef<{ from: string; to: string } | null>(null);
  const waitingForHintRef = useRef(false);
  const [botThinking, setBotThinking] = useState(false);
  const [hintPending, setHintPending] = useState(false);
  const [cameraMoved, setCameraMoved] = useState(false);
  const [promotionPending, setPromotionPending] = useState<{ sq: string; isWhite: boolean } | null>(null);
  const [gameOver, setGameOver] = useState<string | null>(null);
  const [checkmatePending, setCheckmatePending] = useState<{ loserIsWhite: boolean; result: string } | null>(null);
  const [gameEnding, setGameEnding] = useState(false);
  const [playerIsWhite, setPlayerIsWhite] = useState<boolean | null>(null);

  const clearHintHighlight = () => {
    for (const ring of hintRef.current) ring.dispose();
    hintRef.current = [];
  };

  const highlightHint = (from: string, to: string) => {
    if (!chessInitRef.current) return;
    clearHintHighlight();
    const { scene } = chessInitRef.current;
    hintRef.current.push(createRing(`hint_ring_${from}`, from, [0.3, 0.5, 0.9], scene));
    hintRef.current.push(createRing(`hint_ring_${to}`, to, [0.3, 0.8, 0.4], scene));
  };

  const requestHint = () => {
    if (hintCacheRef.current) {
      highlightHint(hintCacheRef.current.from, hintCacheRef.current.to);
    } else {
      waitingForHintRef.current = true;
      setHintPending(true);
    }
  };

  const sendHintRequest = () => {
    if (!hintWorkerRef.current || playerIsWhite === null) return;
    hintCacheRef.current = null;
    const playerColor = playerIsWhite ? "w" : "b";
    const fen = boardToFen(boardRef.current, playerColor, castlingRef.current, enPassantRef.current, halfmoveRef.current, fullmoveRef.current);
    hintWorkerRef.current.postMessage({ type: "move", fen } satisfies WorkerRequest);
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
    triggerCheckmate(loserIsWhite, chessInitRef.current.pieceMap, chessInitRef.current.scene)
      .then(() => setGameOver(result));
  };

  useEffect(() => {
    if (playerIsWhite === null) return;
    const isWhite = playerIsWhite;
    const botColor = isWhite ? "b" : "w";
    workerRef.current = new ChessWorker();

    const setupHintWorker = () => {
      hintWorkerRef.current = new ChessWorker();
      hintWorkerRef.current.onmessage = (e: MessageEvent<WorkerResponse>) => {
        const move = e.data.move;
        if (!move || move.length < 4) return;
        hintCacheRef.current = { from: move.slice(0, 2), to: move.slice(2, 4) };
        if (waitingForHintRef.current) {
          waitingForHintRef.current = false;
          setHintPending(false);
          highlightHint(hintCacheRef.current.from, hintCacheRef.current.to);
        }
      };
    };
    setupHintWorker();

    workerRef.current.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const move = e.data.move;
      console.log("Best move:", move);
      clearHintHighlight();
      setBotThinking(false);
      chessInitRef.current?.setEnabled(true);
      if (!move || move.length < 4 || !chessInitRef.current) return;
      const from = move.slice(0, 2);
      const to = move.slice(2, 4);
      const botPlaysBlack = isWhite;
      const promo = move[4] ? (botPlaysBlack ? move[4].toLowerCase() : move[4].toUpperCase()) : undefined;
      const piece = boardRef.current[from];
      if (!piece || botPlaysBlack !== (piece === piece.toLowerCase())) return;
      const isCapture = !!boardRef.current[to];

      const isEnPassant = piece?.toUpperCase() === "P" && from[0] !== to[0] && !boardRef.current[to] && to === enPassantRef.current;
      halfmoveRef.current = (piece?.toUpperCase() === "P" || isCapture) ? 0 : halfmoveRef.current + 1;
      if (isWhite) fullmoveRef.current += 1;
      castlingRef.current = removeCastlingRights(castlingRef.current, from);
      if (isCapture) castlingRef.current = removeCastlingRights(castlingRef.current, to);
      enPassantRef.current = getEnPassant(piece, from, to);

      if (isEnPassant) {
        const capturedSq = `${to[0]}${from[1]}`;
        delete boardRef.current[capturedSq];
        chessInitRef.current.pieceMap.get(capturedSq)?.dispose();
        chessInitRef.current.pieceMap.delete(capturedSq);
      }

      boardRef.current[to] = promo ?? piece;
      delete boardRef.current[from];
      const ci = chessInitRef.current;
      applyMove(from, to, ci.pieceMap, ci.scene);

      (async () => {
        if (promo) await ci.promotePawn(to, promo);
        if (ci.scene.isDisposed) return;

        const castle = CASTLE_ROOK[`${from}${to}`];
        if (castle) {
          boardRef.current[castle.to] = boardRef.current[castle.from];
          delete boardRef.current[castle.from];
          applyMove(castle.from, castle.to, ci.pieceMap, ci.scene);
        }

        const result = checkKings(boardRef.current);
        if (result) {
          revealCheckmateButton(result.startsWith("Black"), result);
        } else {
          sendHintRequest();
        }
      })();
    };

    const onChessMove = (e: Event) => {
      clearHintHighlight();
      hintWorkerRef.current?.terminate();
      setupHintWorker();
      hintCacheRef.current = null;
      waitingForHintRef.current = false;
      setHintPending(false);
      const { from, to } = (e as CustomEvent<{ from: string; to: string }>).detail;
      const piece = boardRef.current[from];
      const isCapture = !!boardRef.current[to];
      const isEnPassant = piece?.toUpperCase() === "P" && from[0] !== to[0] && !boardRef.current[to] && to === enPassantRef.current;
      halfmoveRef.current = (piece?.toUpperCase() === "P" || isCapture) ? 0 : halfmoveRef.current + 1;
      if (!isWhite) fullmoveRef.current += 1;
      castlingRef.current = removeCastlingRights(castlingRef.current, from);
      if (isCapture) castlingRef.current = removeCastlingRights(castlingRef.current, to);
      enPassantRef.current = getEnPassant(piece, from, to);

      if (isEnPassant && chessInitRef.current) {
        const capturedSq = `${to[0]}${from[1]}`;
        delete boardRef.current[capturedSq];
        chessInitRef.current.pieceMap.get(capturedSq)?.dispose();
        chessInitRef.current.pieceMap.delete(capturedSq);
      }

      boardRef.current[to] = piece;
      delete boardRef.current[from];

      const castle = CASTLE_ROOK[`${from}${to}`];
      if (castle && chessInitRef.current) {
        boardRef.current[castle.to] = boardRef.current[castle.from];
        delete boardRef.current[castle.from];
        applyMove(castle.from, castle.to, chessInitRef.current.pieceMap, chessInitRef.current.scene);
      }

      const isPromotion = (piece === "P" && to[1] === "8") || (piece === "p" && to[1] === "1");
      if (isPromotion && chessInitRef.current) {
        chessInitRef.current.setEnabled(false);
        setPromotionPending({ sq: to, isWhite: piece === "P" });
        return;
      }

      const playerResult = checkKings(boardRef.current);
      if (playerResult) {
        revealCheckmateButton(playerResult.startsWith("Black"), playerResult);
        return;
      }

      const fen = boardToFen(boardRef.current, botColor, castlingRef.current, enPassantRef.current, halfmoveRef.current, fullmoveRef.current);
      console.log(`chess-move: ${from} -> ${to} | FEN: ${fen}`);
      setBotThinking(true);
      chessInitRef.current?.setEnabled(false);
      workerRef.current?.postMessage({ type: "move", fen } satisfies WorkerRequest);
    };
    window.addEventListener("chess-move", onChessMove as EventListener);

    if (!canvasRef.current) return;
    let cancelled = false;
    let dragging = false;
    const canvas = canvasRef.current;
    const onDown = () => { dragging = true; };
    const onMove = () => { if (dragging) setCameraMoved(true); };
    const onUp = () => { dragging = false; };
    const onWheel = () => setCameraMoved(true);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("wheel", onWheel);

    (async () => {
      const init = await initChess(canvas, isWhite);
      if (cancelled) {
        init.cleanup();
      } else {
        chessInitRef.current = init;
        if (isWhite) {
          sendHintRequest();
        } else {
          init.setEnabled(false);
          setBotThinking(true);
          const fen = boardToFen(boardRef.current, botColor, castlingRef.current, enPassantRef.current, halfmoveRef.current, fullmoveRef.current);
          workerRef.current?.postMessage({ type: "move", fen } satisfies WorkerRequest);
        }
      }
    })();

    return () => {
      cancelled = true;
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("wheel", onWheel);
      clearHintHighlight();
      chessInitRef.current?.cleanup();
      chessInitRef.current = null;
      window.removeEventListener("chess-move", onChessMove as EventListener);
      workerRef.current?.terminate();
      workerRef.current = null;
      hintWorkerRef.current?.terminate();
      hintWorkerRef.current = null;
    };
  }, [playerIsWhite]);

  const onPromotionChoose = (pieceCode: string) => {
    if (!promotionPending) return;
    const { sq } = promotionPending;
    boardRef.current[sq] = pieceCode;
    setPromotionPending(null);
    chessInitRef.current?.promotePawn(sq, pieceCode);
    const botColor = playerIsWhite ? "b" : "w";
    const fen = boardToFen(boardRef.current, botColor, castlingRef.current, enPassantRef.current, halfmoveRef.current, fullmoveRef.current);
    setBotThinking(true);
    chessInitRef.current?.setEnabled(false);
    workerRef.current?.postMessage({ type: "move", fen } satisfies WorkerRequest);
  };

  const resetCamera = () => {
    chessInitRef.current?.resetCamera();
  };

  return {
    canvasRef,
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
    onPromotionChoose,
    resetCamera,
    requestHint,
  };
}
