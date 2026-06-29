import React, { useEffect, useRef, useState } from "react";
import { initChess, applyMove } from "../babylon/chessScene";
import { triggerCheckmate } from "../babylon/checkmateScene";
import type { ChessInit } from "../babylon/chessScene";
import type { WorkerRequest, WorkerResponse } from "../webworker/types";
import ChessWorker from "../webworker/chess.worker?worker";
import { PromotionOverlay } from "../babylon/PromotionOverlay";

const CASTLE_ROOK: Record<string, { from: string; to: string }> = {
  e1g1: { from: "h1", to: "f1" },
  e1c1: { from: "a1", to: "d1" },
  e8g8: { from: "h8", to: "f8" },
  e8c8: { from: "a8", to: "d8" },
};

// position initiale — majuscule = blanc, minuscule = noir
const INIT_BOARD: Record<string, string> = {
  a1:"R", b1:"N", c1:"B", d1:"Q", e1:"K", f1:"B", g1:"N", h1:"R",
  a2:"P", b2:"P", c2:"P", d2:"P", e2:"P", f2:"P", g2:"P", h2:"P",
  a7:"p", b7:"p", c7:"p", d7:"p", e7:"p", f7:"p", g7:"p", h7:"p",
  a8:"r", b8:"n", c8:"b", d8:"q", e8:"k", f8:"b", g8:"n", h8:"r",
};

function checkKings(board: Record<string, string>): string | null {
  const pieces = Object.values(board);
  if (!pieces.includes("K")) return "Black wins!";
  if (!pieces.includes("k")) return "White wins!";
  return null;
}

const CASTLING_REMOVE: Record<string, string> = {
  e1: "KQ", e8: "kq", h1: "K", a1: "Q", h8: "k", a8: "q",
};

function removeCastlingRights(current: string, from: string): string {
  const toRemove = CASTLING_REMOVE[from] ?? "";
  return current.split("").filter(c => !toRemove.includes(c)).join("") || "-";
}

// construit la string FEN à partir du board logique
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

export function GamePage({ onBack }: { onBack: () => void }): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  //Vite nous permet d'instancier un worker comme ceci, et d'eviter la syntax plus verbeuse new URL(...)
  // useRef pour garder le worker et la pieceMap sans déclencher de re-render
  const workerRef = useRef<InstanceType<typeof ChessWorker> | null>(null);
  const chessInitRef = useRef<ChessInit | null>(null);
  // état logique du board pour générer le FEN
  const boardRef = useRef<Record<string, string>>({ ...INIT_BOARD });
  // compteurs FEN
  const halfmoveRef = useRef(0);
  const fullmoveRef = useRef(1);
  const castlingRef = useRef("KQkq");
  const enPassantRef = useRef("-");
  const [botThinking, setBotThinking] = useState(false);
  const [cameraMoved, setCameraMoved] = useState(false);
  const [promotionPending, setPromotionPending] = useState<{ sq: string; isWhite: boolean } | null>(null);
  const [gameOver, setGameOver] = useState<string | null>(null);
  const [playerIsWhite, setPlayerIsWhite] = useState<boolean | null>(null);

  //use effect = du code avec side effects (interact with DOM, workers, timers event listeners ...)
  // It is used to execute code once React updated the DOM, and clean when the component disapear
  useEffect(() => {
    if (playerIsWhite === null) return;
    const isWhite = playerIsWhite;
    const botColor = isWhite ? "b" : "w";
    workerRef.current = new ChessWorker();
    // quand le bot répond, on applique son move visuellement et on met à jour le board
    workerRef.current.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const move = e.data.move;
      console.log("Best move:", move);
      setBotThinking(false);
      chessInitRef.current?.setEnabled(true);
      if (!move || move.length < 4 || !chessInitRef.current) return;
      const from = move.slice(0, 2);
      const to = move.slice(2, 4);
      const promo = move[4];
      const piece = boardRef.current[from];
      const isCapture = !!boardRef.current[to];

      const isEnPassant = piece?.toUpperCase() === "P" && from[0] !== to[0] && !boardRef.current[to];
      halfmoveRef.current = (piece?.toUpperCase() === "P" || isCapture) ? 0 : halfmoveRef.current + 1;
      if (isWhite) fullmoveRef.current += 1;
      castlingRef.current = removeCastlingRights(castlingRef.current, from);
      enPassantRef.current = getEnPassant(piece, from, to);

      if (isEnPassant) {
        const capturedSq = `${to[0]}${from[1]}`;
        delete boardRef.current[capturedSq];
        chessInitRef.current.pieceMap.get(capturedSq)?.dispose();
        chessInitRef.current.pieceMap.delete(capturedSq);
      }

      boardRef.current[to] = promo ?? piece;
      delete boardRef.current[from];
      applyMove(from, to, chessInitRef.current.pieceMap, chessInitRef.current.scene);
      if (promo) chessInitRef.current.promotePawn(to, promo);

      const castle = CASTLE_ROOK[`${from}${to}`];
      if (castle) {
        boardRef.current[castle.to] = boardRef.current[castle.from];
        delete boardRef.current[castle.from];
        applyMove(castle.from, castle.to, chessInitRef.current.pieceMap, chessInitRef.current.scene);
      }

      const result = checkKings(boardRef.current);
      if (result) {
        const loserIsWhite = result.startsWith("Black");
        chessInitRef.current?.setEnabled(false);
        triggerCheckmate(loserIsWhite, chessInitRef.current.pieceMap, chessInitRef.current.scene)
          .then(() => setGameOver(result));
        return;
      }
    };

    const onChessMove = (e: Event) => {
      const { from, to } = (e as CustomEvent<{ from: string; to: string }>).detail;
      const piece = boardRef.current[from];
      const isCapture = !!boardRef.current[to];
      const isEnPassant = piece?.toUpperCase() === "P" && from[0] !== to[0] && !boardRef.current[to];
      halfmoveRef.current = (piece?.toUpperCase() === "P" || isCapture) ? 0 : halfmoveRef.current + 1;
      if (!isWhite) fullmoveRef.current += 1;
      castlingRef.current = removeCastlingRights(castlingRef.current, from);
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
        const loserIsWhite = playerResult.startsWith("Black");
        chessInitRef.current?.setEnabled(false);
        if (chessInitRef.current)
          triggerCheckmate(loserIsWhite, chessInitRef.current.pieceMap, chessInitRef.current.scene)
            .then(() => setGameOver(playerResult));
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
	canvas.addEventListener("pointerdown", onDown);
	canvas.addEventListener("pointermove", onMove);
	canvas.addEventListener("pointerup", onUp);
	canvas.addEventListener("wheel", () => setCameraMoved(true));

	(async () => {
		const init = await initChess(canvas, isWhite);
		if (cancelled) {
			init.cleanup();
		} else {
			chessInitRef.current = init;
			if (!isWhite) {
				// joueur = noirs → le bot (blancs) ouvre la partie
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
		chessInitRef.current?.cleanup();
		chessInitRef.current = null;
		window.removeEventListener("chess-move", onChessMove as EventListener);
		workerRef.current?.terminate();
		workerRef.current = null;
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

  const colorBtnStyle: React.CSSProperties = {
    background: "rgba(255,255,255,0.12)",
    color: "#fff",
    border: "1px solid rgba(255,255,255,0.35)",
    borderRadius: 20,
    padding: "10px 28px",
    fontSize: 16,
    fontFamily: "'Exo 2', sans-serif",
    letterSpacing: "0.05em",
    cursor: "pointer",
  };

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
      <button
        onClick={onBack}
        style={{
          alignSelf: "flex-start",
          background: "transparent",
          color: "#fff",
          border: "1px solid #555",
          borderRadius: 6,
          padding: "6px 12px",
          cursor: "pointer",
        }}
      >
        ← Retour
      </button>

      <h1>Chess vs Bot</h1>

      <div
        id="babylon-window"
        style={{
          width: "75vw",
          height: "75vh",
          borderRadius: 8,
          overflow: "hidden",
          boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
          position: "relative",
        }}
      >
        <canvas
          id="canvas"
          ref={canvasRef}
          style={{ width: "100%", height: "100%", display: "block" }}
        />
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Exo+2:wght@600&display=swap');
          @keyframes dot-blink {
            0%, 80%, 100% { opacity: 0; }
            40% { opacity: 1; }
          }
          .dot { animation: dot-blink 1.4s infinite both; }
          .dot:nth-child(2) { animation-delay: 0.2s; }
          .dot:nth-child(3) { animation-delay: 0.4s; }
        `}</style>

        {playerIsWhite === null && (
          <div style={{
            position: "absolute",
            inset: 0,
            background: "rgba(0,0,0,0.8)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 24,
            zIndex: 20,
          }}>
            <span style={{
              fontSize: 28,
              fontFamily: "'Exo 2', sans-serif",
              fontWeight: 600,
              color: "#fff",
              letterSpacing: "0.05em",
            }}>
              Choose your pieces
            </span>
            <div style={{ display: "flex", gap: 16 }}>
              <button style={colorBtnStyle} onClick={() => setPlayerIsWhite(false)}>♔ Blacks</button>
              <button style={colorBtnStyle} onClick={() => setPlayerIsWhite(true)}>♚ Whites</button>
            </div>
          </div>
        )}

        {gameOver && (
          <div style={{
            position: "absolute",
            inset: 0,
            background: "rgba(0,0,0,0.72)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 20,
            zIndex: 10,
          }}>
            <span style={{
              fontSize: 32,
              fontFamily: "'Exo 2', sans-serif",
              fontWeight: 600,
              color: "#fff",
              letterSpacing: "0.05em",
            }}>
              {gameOver}
            </span>
            <button
              onClick={onBack}
              style={{
                background: "rgba(255,255,255,0.12)",
                color: "#fff",
                border: "1px solid rgba(255,255,255,0.35)",
                borderRadius: 20,
                padding: "8px 24px",
                fontSize: 14,
                fontFamily: "'Exo 2', sans-serif",
                cursor: "pointer",
              }}
            >
              ← Return
            </button>
          </div>
        )}

        {promotionPending && (
          <PromotionOverlay
            isWhite={promotionPending.isWhite}
            onChoose={onPromotionChoose}
          />
        )}

        {botThinking && (
          <div style={{
            position: "absolute",
            top: 12,
            left: 0, right: 0,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
          }}>
            <span style={{
              background: "rgba(0,0,0,0.65)",
              color: "#fff",
              padding: "6px 16px",
              borderRadius: 20,
              fontSize: 14,
              fontFamily: "'Exo 2', sans-serif",
              letterSpacing: "0.08em",
            }}>
              Bot thinking<span className="dot">.</span><span className="dot">.</span><span className="dot">.</span>
            </span>
          </div>
        )}

        {cameraMoved && (
          <div style={{
            position: "absolute",
            bottom: 12,
            left: 0, right: 0,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
          }}>
            <button
              onClick={() => { chessInitRef.current?.resetCamera(); setCameraMoved(false); }}
              style={{
                pointerEvents: "all",
                background: "rgba(0,0,0,0.65)",
                color: "#fff",
                border: "1px solid rgba(255,255,255,0.3)",
                borderRadius: 20,
                padding: "6px 16px",
                fontSize: 13,
                fontFamily: "'Exo 2', sans-serif",
                letterSpacing: "0.06em",
                cursor: "pointer",
              }}
            >
              ⌖ Recentrer ⌖
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
