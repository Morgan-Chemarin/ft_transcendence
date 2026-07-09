import React from "react";
import { PromotionOverlay } from "../babylon/PromotionOverlay";
import { useChessGame } from "../babylon/useChessGame";

export function GamePage({ onBack }: { onBack: () => void }): JSX.Element {
  const {
    canvasRef,
    botThinking,
    hintPending,
    cameraMoved,
    setCameraMoved,
    promotionPending,
    gameOver,
    playerIsWhite,
    setPlayerIsWhite,
    onPromotionChoose,
    resetCamera,
    requestHint,
    hintAuto,
    toggleHintAuto,
  } = useChessGame();

  return (
    <div className="h-full bg-[#1a1a1a] text-white flex flex-col items-center p-5">
      <button
        onClick={onBack}
        className="self-start bg-transparent text-white border border-[#555] rounded px-3 py-1.5 cursor-pointer"
      >
        ← Retour
      </button>

      <h1 className="text-2xl font-semibold my-4">Chess vs Bot</h1>

      <div
        id="babylon-window"
        className="w-[75vw] h-[75vh] rounded-lg overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.6)] relative"
      >
        <canvas
          id="canvas"
          ref={canvasRef}
          className="w-full h-full block"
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
          <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-6 z-20">
            <span className="text-[28px] font-semibold tracking-wide" style={{ fontFamily: "'Exo 2', sans-serif" }}>
              Choose your pieces
            </span>
            <div className="flex gap-4">
              <button
                onClick={() => setPlayerIsWhite(false)}
                className="bg-white/10 text-white border border-white/35 rounded-full px-7 py-2.5 text-base tracking-wide cursor-pointer"
                style={{ fontFamily: "'Exo 2', sans-serif" }}
              >
                ♔ Blacks
              </button>
              <button
                onClick={() => setPlayerIsWhite(true)}
                className="bg-white/10 text-white border border-white/35 rounded-full px-7 py-2.5 text-base tracking-wide cursor-pointer"
                style={{ fontFamily: "'Exo 2', sans-serif" }}
              >
                ♚ Whites
              </button>
            </div>
          </div>
        )}

        {gameOver && (
          <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-5 z-10">
            <span className="text-[32px] font-semibold tracking-wide" style={{ fontFamily: "'Exo 2', sans-serif" }}>
              {gameOver}
            </span>
            <button
              onClick={onBack}
              className="bg-white/10 text-white border border-white/35 rounded-full px-6 py-2 text-sm cursor-pointer"
              style={{ fontFamily: "'Exo 2', sans-serif" }}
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
          <div className="absolute top-3 left-0 right-0 flex justify-center pointer-events-none">
            <span
              className="bg-black/65 text-white px-5 py-2 rounded-full text-sm tracking-widest"
              style={{ fontFamily: "'Exo 2', sans-serif" }}
            >
              Bot thinking<span className="dot">.</span><span className="dot">.</span><span className="dot">.</span>
            </span>
          </div>
        )}

        {playerIsWhite !== null && !gameOver && (
          <div className="absolute top-3 right-3 flex items-center gap-2">
            {hintPending && (
              <div className="w-4 h-4 border-2 border-white/60 border-t-transparent rounded-full animate-spin" />
            )}
            <button
              onClick={toggleHintAuto}
              className={`rounded-full px-5 py-2 text-[13px] tracking-wider cursor-pointer border ${
                hintAuto
                  ? "bg-[#3b82f6]/80 text-white border-[#3b82f6]"
                  : "bg-black/65 text-white/80 border-white/30"
              }`}
              style={{ fontFamily: "'Exo 2', sans-serif" }}
            >
              Live hint: {hintAuto ? "ON" : "OFF"}
            </button>
            {!hintAuto && (
              <button
                onClick={requestHint}
                disabled={botThinking}
                className="bg-black/65 text-white border border-white/30 rounded-full px-5 py-2 text-[13px] tracking-wider cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ fontFamily: "'Exo 2', sans-serif" }}
              >
                Hint
              </button>
            )}
          </div>
        )}

        {cameraMoved && (
          <div className="absolute bottom-3 left-0 right-0 flex justify-center pointer-events-none">
            <button
              onClick={() => { resetCamera(); setCameraMoved(false); }}
              className="pointer-events-auto bg-black/65 text-white border border-white/30 rounded-full px-5 py-2 text-[13px] tracking-wider cursor-pointer"
              style={{ fontFamily: "'Exo 2', sans-serif" }}
            >
              ⌖ Recentrer ⌖
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
