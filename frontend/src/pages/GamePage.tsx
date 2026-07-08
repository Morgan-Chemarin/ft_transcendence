import React from "react";
import { PromotionOverlay } from "../babylon/PromotionOverlay";
import { useChessGame } from "../babylon/useChessGame";

function TavernButton({ children, className, style, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>): JSX.Element {
  return (
    <button
      {...rest}
      className={`cursor-pointer rounded-md border border-[#2a1a0c] text-[#f4e7c9] transition-all hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed ${className ?? ""}`}
      style={{
        fontFamily: "'Grenze Gotisch', serif",
        fontWeight: 600,
        background: "linear-gradient(#6f4d27, #4a3117)",
        boxShadow: "inset 0 1px 0 rgba(255,220,150,0.25), 0 2px 6px rgba(0,0,0,0.4)",
        ...style,
      }}
    >
      {children}
    </button>
  );
}

function CheckmateBanner({ onContinue }: { onContinue: () => void }): JSX.Element {
  return (
    <div className="absolute inset-0 flex items-end justify-center pb-12 z-10 pointer-events-none">
      <div
        className="pointer-events-auto flex flex-col items-center gap-3 rounded-lg border-4 border-[#3d2b18] px-14 py-6"
        style={{
          fontFamily: "'Grenze Gotisch', serif",
          background: "radial-gradient(120% 120% at 50% 0%, #efe3c4 0%, #e2d0a4 55%, #c9b27c 100%)",
          boxShadow: "inset 0 0 22px rgba(90,60,20,0.35), 0 0 60px rgba(224,152,58,0.35), 0 12px 40px rgba(0,0,0,0.6)",
          animation: "cm-rise 0.55s cubic-bezier(0.22,1,0.36,1) both",
        }}
      >
        <div className="flex items-center gap-5">
          <span className="text-[26px] text-[#6b4a25]">⚜</span>
          <span
            className="text-[40px] leading-none text-[#3a2412]"
            style={{ fontWeight: 700, textShadow: "0 1px 0 rgba(255,248,225,0.55)" }}
          >
            Checkmate
          </span>
          <span className="text-[26px] text-[#6b4a25]">⚜</span>
        </div>
        <div className="h-px w-32 bg-[#6b4e2a]/50" />
        <TavernButton onClick={onContinue} className="px-10 py-1.5 text-[19px]">
          Continue
        </TavernButton>
      </div>
    </div>
  );
}

export function GamePage({ onBack }: { onBack: () => void }): JSX.Element {
  const {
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
  } = useChessGame();

  return (
    <div className="h-full bg-[#1a1a1a] text-white flex flex-col items-center p-5">
      <TavernButton onClick={onBack} className="self-start px-4 py-1.5 text-[15px]">
        ← Retour
      </TavernButton>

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
          @import url('https://fonts.googleapis.com/css2?family=Exo+2:wght@600&family=Grenze+Gotisch:wght@400;600;700&display=swap');
          @keyframes dot-blink {
            0%, 80%, 100% { opacity: 0; }
            40% { opacity: 1; }
          }
          .dot { animation: dot-blink 1.4s infinite both; }
          .dot:nth-child(2) { animation-delay: 0.2s; }
          .dot:nth-child(3) { animation-delay: 0.4s; }
          @keyframes cm-rise {
            from { opacity: 0; transform: translateY(28px); }
            to   { opacity: 1; transform: translateY(0); }
          }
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

        {checkmatePending && !gameOver && <CheckmateBanner onContinue={playCheckmate} />}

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
              className="flex items-center gap-2 px-5 py-2 rounded-md border border-[#2a1a0c] text-[#f4e7c9] text-[15px]"
              style={{
                fontFamily: "'Grenze Gotisch', serif",
                fontWeight: 600,
                background: "linear-gradient(#6f4d27, #4a3117)",
                boxShadow: "inset 0 1px 0 rgba(255,220,150,0.25), 0 2px 8px rgba(0,0,0,0.5)",
              }}
            >
              Opponent is thinking<span className="dot">.</span><span className="dot">.</span><span className="dot">.</span>
            </span>
          </div>
        )}

        {playerIsWhite !== null && !gameOver && !gameEnding && (
          <div className="absolute top-3 right-3 flex items-center gap-2">
            {hintPending && (
              <div className="w-4 h-4 border-2 border-white/60 border-t-transparent rounded-full animate-spin" />
            )}
            <TavernButton onClick={requestHint} disabled={botThinking} className="px-6 py-2 text-[16px]">
              Hint
            </TavernButton>
          </div>
        )}

        {cameraMoved && !gameEnding && (
          <div className="absolute bottom-3 left-0 right-0 flex justify-center pointer-events-none">
            <TavernButton onClick={() => { resetCamera(); setCameraMoved(false); }} className="pointer-events-auto px-5 py-2 text-[15px]">
              ⌖ Recenter ⌖
            </TavernButton>
          </div>
        )}
      </div>
    </div>
  );
}
