import React from "react";
import { PromotionOverlay } from "../babylon/PromotionOverlay";
import { useChessGame, type Difficulty } from "../babylon/useChessGame";

function TavernButton({
  children,
  className,
  style,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>): JSX.Element {
  return (
    <button
      {...rest}
      className={`cursor-pointer rounded-md border border-[#2a1a0c] text-[#f4e7c9] transition-all hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed ${className ?? ""}`}
      style={{
        fontFamily: "'Grenze Gotisch', serif",
        fontWeight: 600,
        background: "linear-gradient(#6f4d27, #4a3117)",
        boxShadow:
          "inset 0 1px 0 rgba(255,220,150,0.25), 0 2px 6px rgba(0,0,0,0.4)",
        ...style,
      }}
    >
      {children}
    </button>
  );
}

function ParchmentPanel({
  children,
  dark = false,
  outerClassName = "",
  innerClassName = "",
}: {
  children: React.ReactNode;
  dark?: boolean;
  outerClassName?: string;
  innerClassName?: string;
}): JSX.Element {
  return (
    <div
      className={`absolute inset-0 flex items-center justify-center ${outerClassName}`}
      style={{
        background:
          "radial-gradient(ellipse at center, rgba(10,6,2,0.82) 0%, rgba(0,0,0,0.93) 100%)",
      }}
    >
      <div
        className={`flex flex-col items-center rounded-xl border-4 border-[#3d2b18] ${innerClassName}`}
        style={{
          fontFamily: "'Grenze Gotisch', serif",
          background: dark
            ? "radial-gradient(120% 120% at 50% 0%, #2e2016 0%, #1a1208 100%)"
            : "radial-gradient(120% 120% at 50% 0%, #efe3c4 0%, #e2d0a4 55%, #c9b27c 100%)",
          boxShadow: dark
            ? "inset 0 0 30px rgba(0,0,0,0.5), 0 0 80px rgba(100,70,20,0.2), 0 20px 60px rgba(0,0,0,0.8)"
            : "inset 0 0 30px rgba(90,60,20,0.4), 0 0 80px rgba(180,120,40,0.25), 0 20px 60px rgba(0,0,0,0.7)",
          animation: "cm-rise 0.5s cubic-bezier(0.22,1,0.36,1) both",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function ChooseSideBanner({
  onChoose,
}: {
  onChoose: (isWhite: boolean) => void;
}): JSX.Element {
  return (
    <ParchmentPanel outerClassName="z-20" innerClassName="gap-10 px-24 py-16">
      <div className="flex items-center gap-4">
        <span className="text-[30px] text-[#6b4a25]">⚜</span>
        <span
          className="text-[56px] leading-none text-[#3a2412]"
          style={{
            fontWeight: 700,
            letterSpacing: "0.04em",
            textShadow: "0 1px 0 rgba(255,248,225,0.55)",
          }}
        >
          Choose Your Side
        </span>
        <span className="text-[30px] text-[#6b4a25]">⚜</span>
      </div>
      <div className="h-px w-72 bg-[#6b4e2a]/50" />
      <div className="flex gap-8">
        <button
          onClick={() => onChoose(false)}
          className="group flex flex-col items-center gap-4 px-16 py-9 rounded-lg border-2 border-[#3d2b18] cursor-pointer transition-all duration-200 hover:scale-105 hover:border-[#c9a84c]"
          style={{
            fontFamily: "'Grenze Gotisch', serif",
            background: "linear-gradient(160deg, #2e2016 0%, #1a1208 100%)",
            boxShadow:
              "0 4px 16px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,220,150,0.08)",
          }}
        >
          <span className="text-[96px] leading-none transition-transform duration-200 group-hover:scale-110 text-[#d4b483]">
            ♚
          </span>
          <span
            className="text-[32px] text-[#e2d0a4]"
            style={{ fontWeight: 700 }}
          >
            Blacks
          </span>
        </button>
        <button
          onClick={() => onChoose(true)}
          className="group flex flex-col items-center gap-4 px-16 py-9 rounded-lg border-2 border-[#c9b27c] cursor-pointer transition-all duration-200 hover:scale-105 hover:border-[#6b4a25]"
          style={{
            fontFamily: "'Grenze Gotisch', serif",
            background: "linear-gradient(160deg, #f7f0e0 0%, #e8d9b4 100%)",
            boxShadow:
              "0 4px 16px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.6)",
          }}
        >
          <span className="text-[96px] leading-none transition-transform duration-200 group-hover:scale-110 text-[#1a1208]">
            ♔
          </span>
          <span
            className="text-[32px] text-[#3a2412]"
            style={{ fontWeight: 700 }}
          >
            Whites
          </span>
        </button>
      </div>
    </ParchmentPanel>
  );
}

function ChooseDifficultyBanner({
  onChoose,
}: {
  onChoose: (d: Difficulty) => void;
}): JSX.Element {
  const options: { key: Difficulty; label: string; desc: string }[] = [
    { key: "easy", label: "Easy", desc: "depth 2" },
    { key: "medium", label: "Medium", desc: "depth 5 · 3s" },
    { key: "hard", label: "Hard", desc: "depth 12 · 20s" },
  ];
  return (
    <ParchmentPanel outerClassName="z-20" innerClassName="gap-10 px-24 py-16">
      <div className="flex items-center gap-4">
        <span className="text-[30px] text-[#6b4a25]">⚜</span>
        <span
          className="text-[56px] leading-none text-[#3a2412]"
          style={{
            fontWeight: 700,
            letterSpacing: "0.04em",
            textShadow: "0 1px 0 rgba(255,248,225,0.55)",
          }}
        >
          Choose Difficulty
        </span>
        <span className="text-[30px] text-[#6b4a25]">⚜</span>
      </div>
      <div className="h-px w-72 bg-[#6b4e2a]/50" />
      <div className="flex gap-6">
        {options.map((o) => (
          <button
            key={o.key}
            onClick={() => onChoose(o.key)}
            className="group flex flex-col items-center gap-2 px-12 py-8 rounded-lg border-2 border-[#3d2b18] cursor-pointer transition-all duration-200 hover:scale-105 hover:border-[#c9a84c]"
            style={{
              fontFamily: "'Grenze Gotisch', serif",
              background: "linear-gradient(160deg, #2e2016 0%, #1a1208 100%)",
              boxShadow:
                "0 4px 16px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,220,150,0.08)",
            }}
          >
            <span
              className="text-[32px] text-[#e2d0a4]"
              style={{ fontWeight: 700 }}
            >
              {o.label}
            </span>
            <span className="text-[16px] text-[#b89a68]">{o.desc}</span>
          </button>
        ))}
      </div>
    </ParchmentPanel>
  );
}

function GameOverBanner({
  result,
  onBack,
}: {
  result: string;
  onBack: () => void;
}): JSX.Element {
  const blackWins = result.startsWith("Black");
  return (
    <ParchmentPanel
      dark={blackWins}
      outerClassName="z-10"
      innerClassName="gap-7 px-20 py-12"
    >
      <div className="flex items-center gap-5">
        <span
          className={`text-[30px] ${blackWins ? "text-[#c9a84c]" : "text-[#6b4a25]"}`}
        >
          ⚜
        </span>
        <span
          className={`text-[52px] leading-none ${blackWins ? "text-[#d4b483]" : "text-[#3a2412]"}`}
          style={{
            fontWeight: 700,
            textShadow: blackWins
              ? "0 1px 0 rgba(0,0,0,0.5)"
              : "0 1px 0 rgba(255,248,225,0.55)",
          }}
        >
          {result}
        </span>
        <span
          className={`text-[30px] ${blackWins ? "text-[#c9a84c]" : "text-[#6b4a25]"}`}
        >
          ⚜
        </span>
      </div>
      <span
        className={`text-[110px] leading-none ${blackWins ? "text-[#d4b483]" : "text-[#1a1208]"}`}
      >
        {blackWins ? "♚" : "♔"}
      </span>
      <div
        className={`h-px w-64 ${blackWins ? "bg-[#c9a84c]/30" : "bg-[#6b4e2a]/50"}`}
      />
      <TavernButton onClick={onBack} className="px-10 py-2 text-[20px]">
        ← Return
      </TavernButton>
    </ParchmentPanel>
  );
}

function CheckmateBanner({
  onContinue,
}: {
  onContinue: () => void;
}): JSX.Element {
  return (
    <div className="absolute inset-0 flex items-end justify-center pb-12 z-10 pointer-events-none">
      <div
        className="pointer-events-auto flex flex-col items-center gap-3 rounded-lg border-4 border-[#3d2b18] px-14 py-6"
        style={{
          fontFamily: "'Grenze Gotisch', serif",
          background:
            "radial-gradient(120% 120% at 50% 0%, #efe3c4 0%, #e2d0a4 55%, #c9b27c 100%)",
          boxShadow:
            "inset 0 0 22px rgba(90,60,20,0.35), 0 0 60px rgba(224,152,58,0.35), 0 12px 40px rgba(0,0,0,0.6)",
          animation: "cm-rise 0.55s cubic-bezier(0.22,1,0.36,1) both",
        }}
      >
        <div className="flex items-center gap-5">
          <span className="text-[26px] text-[#6b4a25]">⚜</span>
          <span
            className="text-[40px] leading-none text-[#3a2412]"
            style={{
              fontWeight: 700,
              textShadow: "0 1px 0 rgba(255,248,225,0.55)",
            }}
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
    difficulty,
    chooseDifficulty,
    onPromotionChoose,
    resetCamera,
    requestHint,
    hintAuto,
    toggleHintAuto,
  } = useChessGame();

  return (
    <div className="h-full bg-[#1a1a1a] text-white flex flex-col items-center p-5">
      <TavernButton
        onClick={onBack}
        className="self-start px-4 py-1.5 text-[15px]"
      >
        ← Retour
      </TavernButton>

      <h1 className="text-2xl font-semibold my-4">Chess vs Bot</h1>

      <div
        id="babylon-window"
        className="w-[75vw] h-[75vh] rounded-lg overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.6)] relative"
      >
        <canvas id="canvas" ref={canvasRef} className="w-full h-full block" />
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

        {difficulty === null ? (
          <ChooseDifficultyBanner onChoose={chooseDifficulty} />
        ) : (
          playerIsWhite === null && (
            <ChooseSideBanner onChoose={setPlayerIsWhite} />
          )
        )}

        {checkmatePending && !gameOver && (
          <CheckmateBanner onContinue={playCheckmate} />
        )}

        {gameOver && <GameOverBanner result={gameOver} onBack={onBack} />}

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
                boxShadow:
                  "inset 0 1px 0 rgba(255,220,150,0.25), 0 2px 8px rgba(0,0,0,0.5)",
              }}
            >
              Opponent is thinking<span className="dot">.</span>
              <span className="dot">.</span>
              <span className="dot">.</span>
            </span>
          </div>
        )}

        {playerIsWhite !== null && !gameOver && !gameEnding && (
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

        {cameraMoved && !gameEnding && (
          <div className="absolute bottom-3 left-0 right-0 flex justify-center pointer-events-none">
            <TavernButton
              onClick={() => {
                resetCamera();
                setCameraMoved(false);
              }}
              className="pointer-events-auto px-5 py-2 text-[15px]"
            >
              ⌖ Recenter ⌖
            </TavernButton>
          </div>
        )}
      </div>
    </div>
  );
}
