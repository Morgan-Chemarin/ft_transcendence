import React, { useEffect, useRef, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { PromotionOverlay } from "../babylon/PromotionOverlay";
import {
  useChessGame,
  type Difficulty,
  type GameConfig,
} from "../babylon/useChessGame";
import { useAuth } from "../context/AuthContext";
import { TimerChip } from "../components/GameTimers";
import { useGameClock } from "../timer/useGameClock";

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
      className={`absolute inset-0 overflow-y-auto ${outerClassName}`}
      style={{
        background:
          "radial-gradient(ellipse at center, rgba(10,6,2,0.82) 0%, rgba(0,0,0,0.93) 100%)",
      }}
    >
      {/* min-h-full: centers the panel when it fits, lets it scroll (no top clip) when taller.
          Extra bottom padding on mobile gives room to scroll the last option into view. */}
      <div className="min-h-full flex items-center justify-center p-3 pb-28 sm:pb-3">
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
    </div>
  );
}

// Small inline tag shown next to a player's name while they are disconnected.
function OfflineTag({ secsLeft }: { secsLeft: number | null }): JSX.Element {
  return (
    <span
      className="flex items-center gap-1 text-[12px] text-amber-400/90 whitespace-nowrap"
      style={{ fontFamily: "'Roboto', sans-serif" }}
      title="Opponent disconnected"
    >
      <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
      disconnected{secsLeft != null ? ` · ${secsLeft}s` : ""}
    </span>
  );
}

function ChooseSideBanner({
  onChoose,
}: {
  onChoose: (isWhite: boolean) => void;
}): JSX.Element {
  return (
    <ParchmentPanel
      outerClassName="z-20"
      innerClassName="gap-5 sm:gap-10 px-6 sm:px-24 py-8 sm:py-16 max-w-[92vw]"
    >
      <div className="flex items-center gap-4">
        <span className="text-[18px] sm:text-[30px] text-[#6b4a25]">⚜</span>
        <span
          className="text-[32px] sm:text-[56px] leading-none text-[#3a2412]"
          style={{
            fontWeight: 700,
            letterSpacing: "0.04em",
            textShadow: "0 1px 0 rgba(255,248,225,0.55)",
          }}
        >
          Choose Your Side
        </span>
        <span className="text-[18px] sm:text-[30px] text-[#6b4a25]">⚜</span>
      </div>
      <div className="h-px w-48 sm:w-72 bg-[#6b4e2a]/50" />
      <div className="flex gap-4 sm:gap-8">
        <button
          onClick={() => onChoose(false)}
          className="group flex flex-col items-center gap-2 sm:gap-4 px-8 sm:px-16 py-5 sm:py-9 rounded-lg border-2 border-[#3d2b18] cursor-pointer transition-all duration-200 hover:scale-105 hover:border-[#c9a84c]"
          style={{
            fontFamily: "'Grenze Gotisch', serif",
            background: "linear-gradient(160deg, #2e2016 0%, #1a1208 100%)",
            boxShadow:
              "0 4px 16px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,220,150,0.08)",
          }}
        >
          <span className="text-[60px] sm:text-[96px] leading-none transition-transform duration-200 group-hover:scale-110 text-[#d4b483]">
            ♚
          </span>
          <span
            className="text-[22px] sm:text-[32px] text-[#e2d0a4]"
            style={{ fontWeight: 700 }}
          >
            Blacks
          </span>
        </button>
        <button
          onClick={() => onChoose(true)}
          className="group flex flex-col items-center gap-2 sm:gap-4 px-8 sm:px-16 py-5 sm:py-9 rounded-lg border-2 border-[#c9b27c] cursor-pointer transition-all duration-200 hover:scale-105 hover:border-[#6b4a25]"
          style={{
            fontFamily: "'Grenze Gotisch', serif",
            background: "linear-gradient(160deg, #f7f0e0 0%, #e8d9b4 100%)",
            boxShadow:
              "0 4px 16px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.6)",
          }}
        >
          <span className="text-[60px] sm:text-[96px] leading-none transition-transform duration-200 group-hover:scale-110 text-[#1a1208]">
            ♔
          </span>
          <span
            className="text-[22px] sm:text-[32px] text-[#3a2412]"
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
  const options: { key: Difficulty; label: string }[] = [
    { key: "veryEasy", label: "Very Easy" },
    { key: "easy", label: "Easy" },
    { key: "medium", label: "Medium" },
    { key: "hard", label: "Hard" },
  ];
  return (
    <ParchmentPanel
      outerClassName="z-20"
      innerClassName="gap-5 sm:gap-10 px-6 sm:px-24 py-8 sm:py-16 max-w-[92vw]"
    >
      <div className="flex items-center gap-4">
        <span className="text-[18px] sm:text-[30px] text-[#6b4a25]">⚜</span>
        <span
          className="text-[32px] sm:text-[56px] leading-none text-[#3a2412]"
          style={{
            fontWeight: 700,
            letterSpacing: "0.04em",
            textShadow: "0 1px 0 rgba(255,248,225,0.55)",
          }}
        >
          Choose Difficulty
        </span>
        <span className="text-[18px] sm:text-[30px] text-[#6b4a25]">⚜</span>
      </div>
      <div className="h-px w-48 sm:w-72 bg-[#6b4e2a]/50" />
      {}
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 min-[1920px]:grid-cols-4 gap-3 sm:gap-6 w-full">
        {options.map((o) => (
          <button
            key={o.key}
            onClick={() => onChoose(o.key)}
            className="group flex flex-col items-center justify-center gap-1 sm:gap-2 w-full px-8 sm:px-12 py-4 sm:py-8 rounded-lg border-2 border-[#3d2b18] cursor-pointer transition-all duration-200 hover:scale-105 hover:border-[#c9a84c]"
            style={{
              fontFamily: "'Grenze Gotisch', serif",
              background: "linear-gradient(160deg, #2e2016 0%, #1a1208 100%)",
              boxShadow:
                "0 4px 16px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,220,150,0.08)",
            }}
          >
            <span
              className="text-[22px] sm:text-[32px] text-[#e2d0a4] text-center whitespace-nowrap"
              style={{ fontWeight: 700 }}
            >
              {o.label}
            </span>
          </button>
        ))}
      </div>
    </ParchmentPanel>
  );
}

const CONNECTION_TEXT = {
  loading: "Entering the tavern",
  waiting_opponent: "Waiting for your opponent",
  opponent_gone: "Opponent lost connection",
} as const;

// Covers the board until both players are in: scene loading (both modes), then
// the opponent's own loading, then a drop mid-game (PvP only).
function ConnectionBanner({
  stage,
  secsLeft,
  outcome,
}: {
  stage: keyof typeof CONNECTION_TEXT;
  secsLeft: number | null;
  outcome: "cancel" | "forfeit" | null;
}): JSX.Element {
  // Every countdown is backed by a real 30s server timer, so they say what
  // actually happens when they hit zero.
  const countdown =
    secsLeft === null || outcome === null
      ? null
      : outcome === "forfeit"
        ? `Forfeit in ${secsLeft}s`
        : `Match cancelled in ${secsLeft}s`;
  return (
    <ParchmentPanel
      dark
      outerClassName="z-10"
      innerClassName="gap-5 px-10 sm:px-16 py-8 sm:py-10 max-w-[92vw]"
    >
      <span className="text-[44px] sm:text-[64px] leading-none text-[#d4b483]">
        ♜
      </span>
      <span
        className="text-[20px] sm:text-[28px] leading-none text-[#d4b483] text-center"
        style={{ fontWeight: 600, textShadow: "0 1px 0 rgba(0,0,0,0.5)" }}
      >
        {CONNECTION_TEXT[stage]}
        <span className="dot">.</span>
        <span className="dot">.</span>
        <span className="dot">.</span>
      </span>
      <div className="h-px w-40 sm:w-56 bg-[#c9a84c]/30" />
      <div className="w-5 h-5 border-2 border-[#c9a84c]/70 border-t-transparent rounded-full animate-spin" />
      {countdown && (
        <span
          className="text-[12px] sm:text-[14px] text-[#d4b483]/60 tabular-nums"
          style={{ fontFamily: "'Exo 2', sans-serif" }}
        >
          {countdown}
        </span>
      )}
    </ParchmentPanel>
  );
}

const CANCELLED_TEXT: Record<string, { title: string; detail: string }> = {
  ready_timeout: {
    title: "Match cancelled",
    detail: "Your opponent never finished loading the board.",
  },
  opponent_left: {
    title: "Match cancelled",
    detail: "Your opponent left before the game started.",
  },
  /*
    Reached by refreshing onto a game whose row is gone. A cancelled game and an
    id that never existed look the same from here, so this stays true of both
    rather than claiming a cancellation that may not have happened.
  */
  game_gone: {
    title: "Game unavailable",
    detail: "This game no longer exists.",
  },
};

// The match was dropped before it ever started, so there is no result to show.
function GameCancelledBanner({
  reason,
  onBack,
}: {
  reason: string;
  onBack: () => void;
}): JSX.Element {
  const text = CANCELLED_TEXT[reason] ?? CANCELLED_TEXT.game_gone;
  return (
    <ParchmentPanel
      dark
      outerClassName="z-10"
      innerClassName="gap-5 px-10 sm:px-16 py-8 sm:py-10 max-w-[92vw]"
    >
      <span
        className="text-[22px] sm:text-[32px] leading-none text-[#d4b483] text-center"
        style={{ fontWeight: 700, textShadow: "0 1px 0 rgba(0,0,0,0.5)" }}
      >
        {text.title}
      </span>
      <div className="h-px w-40 sm:w-56 bg-[#c9a84c]/30" />
      <span
        className="text-[13px] sm:text-[15px] text-[#d4b483]/70 text-center"
        style={{ fontFamily: "'Exo 2', sans-serif" }}
      >
        {text.detail}
      </span>
      <TavernButton
        onClick={onBack}
        className="px-6 sm:px-10 py-2 text-[15px] sm:text-[20px]"
      >
        ← Return
      </TavernButton>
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
      innerClassName="gap-4 sm:gap-7 px-8 sm:px-20 py-6 sm:py-12 max-w-[92vw]"
    >
      <div className="flex items-center gap-3 sm:gap-5">
        <span
          className={`text-[18px] sm:text-[30px] ${blackWins ? "text-[#c9a84c]" : "text-[#6b4a25]"}`}
        >
          ⚜
        </span>
        <span
          className={`text-[30px] sm:text-[52px] leading-none ${blackWins ? "text-[#d4b483]" : "text-[#3a2412]"}`}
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
          className={`text-[18px] sm:text-[30px] ${blackWins ? "text-[#c9a84c]" : "text-[#6b4a25]"}`}
        >
          ⚜
        </span>
      </div>
      <span
        className={`text-[64px] sm:text-[110px] leading-none ${blackWins ? "text-[#d4b483]" : "text-[#1a1208]"}`}
      >
        {blackWins ? "♚" : "♔"}
      </span>
      <div
        className={`h-px w-44 sm:w-64 ${blackWins ? "bg-[#c9a84c]/30" : "bg-[#6b4e2a]/50"}`}
      />
      <TavernButton
        onClick={onBack}
        className="px-6 sm:px-10 py-2 text-[15px] sm:text-[20px]"
      >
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
        className="pointer-events-auto flex flex-col items-center gap-2 sm:gap-3 rounded-lg border-4 border-[#3d2b18] px-6 sm:px-14 py-4 sm:py-6 max-w-[92vw]"
        style={{
          fontFamily: "'Grenze Gotisch', serif",
          background:
            "radial-gradient(120% 120% at 50% 0%, #efe3c4 0%, #e2d0a4 55%, #c9b27c 100%)",
          boxShadow:
            "inset 0 0 22px rgba(90,60,20,0.35), 0 0 60px rgba(224,152,58,0.35), 0 12px 40px rgba(0,0,0,0.6)",
          animation: "cm-rise 0.55s cubic-bezier(0.22,1,0.36,1) both",
        }}
      >
        <div className="flex items-center gap-3 sm:gap-5">
          <span className="text-[18px] sm:text-[26px] text-[#6b4a25]">⚜</span>
          <span
            className="text-[28px] sm:text-[40px] leading-none text-[#3a2412]"
            style={{
              fontWeight: 700,
              textShadow: "0 1px 0 rgba(255,248,225,0.55)",
            }}
          >
            Checkmate
          </span>
          <span className="text-[18px] sm:text-[26px] text-[#6b4a25]">⚜</span>
        </div>
        <div className="h-px w-24 sm:w-32 bg-[#6b4e2a]/50" />
        <TavernButton
          onClick={onContinue}
          className="px-6 sm:px-10 py-1.5 text-[15px] sm:text-[19px]"
        >
          Continue
        </TavernButton>
      </div>
    </div>
  );
}

export function GamePage({ onBack }: { onBack: () => void }): JSX.Element {
  const { gameId } = useParams();
  const { user } = useAuth();
  const { whiteId } = (useLocation().state ?? {}) as { whiteId?: number };
  // A gameId in the URL always means PvP. whiteId (our color) may be missing when
  // the URL is opened directly or the router state was lost on back-navigation; in
  // that case we pass null and the hook resolves our side from the backend.
  const pvpConfig: GameConfig | null =
    gameId !== undefined && user
      ? {
          mode: "pvp",
          gameId: Number(gameId),
          playerIsWhite: whiteId !== undefined ? whiteId === user.id : null,
          myUserId: user.id,
        }
      : null;
  const isPvp = pvpConfig !== null;

  const {
    canvasRef,
    botThinking,
    canUndo,
    undoMove,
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
    resign,
    offerDraw,
    respondDraw,
    incomingDrawOffer,
    drawOfferSent,
    notice,
    opponentName,
    gameUnavailable,
    connectionStage,
    stageSecsLeft,
    stageOutcome,
    gameCancelled,
  } = useChessGame(pvpConfig ?? { mode: "bot" });

  // The PvP game in the URL is finished or not ours: leave the page.
  useEffect(() => {
    if (gameUnavailable) onBack();
  }, [gameUnavailable, onBack]);

  const windowRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) windowRef.current?.requestFullscreen();
    else document.exitFullscreen();
  };

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const [idle, setIdle] = useState(false);

  useEffect(() => {
    if (!isFullscreen) {
      setIdle(false);
      return;
    }
    let timer: number;
    const wake = () => {
      setIdle((prev) => (prev ? false : prev));
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), 5000);
    };
    const events = ["pointermove", "pointerdown", "keydown", "wheel"];
    events.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    wake();
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, wake));
    };
  }, [isFullscreen]);

  const controlsHidden = isFullscreen && idle;
  const fade = `transition-opacity duration-500 ${
    controlsHidden ? "opacity-0 pointer-events-none" : "opacity-100"
  }`;

  // name bars: opponent above the board, us below. PvP only,
  // hidden in fullscreen, and once our side + the opponent's name are known.
  const showNames =
    isPvp && !isFullscreen && playerIsWhite !== null && !!opponentName && !!user;

  // Freeze the clock once the game is over / ending, so it stops counting down.
  const { whiteTime, blackTime, activeColor } = useGameClock(!gameOver && !gameEnding);
  const clockReady = isPvp && playerIsWhite !== null && activeColor !== null;
  const myTime = playerIsWhite ? whiteTime : blackTime;
  const oppTime = playerIsWhite ? blackTime : whiteTime;
  const myActive = activeColor === (playerIsWhite ? "w" : "b");
  const oppActive = activeColor === (playerIsWhite ? "b" : "w");

  return (
    <div className="h-full bg-[#1a1a1a] text-white flex flex-col items-center p-3 sm:p-5">
      {}
      {!isPvp && (
        <TavernButton
          onClick={onBack}
          className="self-start px-4 py-1.5 text-[15px]"
        >
          ← Back
        </TavernButton>
      )}
      {showNames && (
        <div className="w-full flex justify-center mt-2 mb-1.5">
          <div className="w-full max-w-[80vh] min-[1400px]:max-w-[1400px] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[17px] font-bold" style={{ fontFamily: "'Roboto', sans-serif" }}>
                {opponentName}
              </span>
              {connectionStage === "opponent_gone" && (
                <OfflineTag secsLeft={stageSecsLeft} />
              )}
            </div>
            {clockReady && <TimerChip time={oppTime} active={oppActive} />}
          </div>
        </div>
      )}
      <div
        id="babylon-window"
        ref={windowRef}
        className={`w-full max-w-[80vh] aspect-square min-[1400px]:max-w-[1400px] min-[1400px]:aspect-auto min-[1400px]:h-[78vh] rounded-lg overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.6)] relative${
          controlsHidden ? " cursor-none" : ""
        }`}
      >
        <canvas
          id="canvas"
          ref={canvasRef}
          className="w-full h-full block touch-none"
        />

        {}
        {isFullscreen && clockReady && !gameOver && !gameEnding && (
          <>
            <div className="pointer-events-none absolute z-30 flex items-center gap-2 top-2 left-1/2 -translate-x-1/2 min-[1400px]:top-[calc(50%-2.6rem)] min-[1400px]:left-auto min-[1400px]:right-3 min-[1400px]:translate-x-0">
              <span className="text-[13px] font-bold text-white/90" style={{ fontFamily: "'Roboto', sans-serif" }}>
                {opponentName}
              </span>
              {connectionStage === "opponent_gone" && (
                <OfflineTag secsLeft={stageSecsLeft} />
              )}
              <TimerChip time={oppTime} active={oppActive} />
            </div>
            <div className="pointer-events-none absolute z-30 flex items-center gap-2 bottom-2 left-1/2 -translate-x-1/2 min-[1400px]:bottom-[calc(50%-2.6rem)] min-[1400px]:left-auto min-[1400px]:right-3 min-[1400px]:translate-x-0">
              <span className="text-[13px] font-bold text-white/90" style={{ fontFamily: "'Roboto', sans-serif" }}>
                {user!.username}
              </span>
              <TimerChip time={myTime} active={myActive} />
            </div>
          </>
        )}

        <TavernButton
          onClick={toggleFullscreen}
          className={`absolute top-2 left-2 sm:top-3 sm:left-3 z-30 px-[clamp(8px,2vmin,16px)] py-[clamp(3px,0.9vmin,6px)] text-[clamp(10px,2.8vmin,14px)] ${fade}`}
        >
          {isFullscreen ? "⤢ Exit" : "⛶ Fullscreen"}
        </TavernButton>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Exo+2:wght@600&family=Grenze+Gotisch:wght@400;600;700&family=Roboto:wght@400;500;700&display=swap');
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

        {!isPvp &&
          (difficulty === null ? (
            <ChooseDifficultyBanner onChoose={chooseDifficulty} />
          ) : (
            playerIsWhite === null && (
              <ChooseSideBanner onChoose={setPlayerIsWhite} />
            )
          ))}

        {gameCancelled ? (
          <GameCancelledBanner reason={gameCancelled} onBack={onBack} />
        ) : (
          // opponent_gone no longer blocks the board: the game continues (see the
          // OfflineTag next to the name), so only the loading/waiting stages show
          // the full-screen banner.
          connectionStage &&
          connectionStage !== "opponent_gone" && (
            <ConnectionBanner
              stage={connectionStage}
              secsLeft={stageSecsLeft}
              outcome={stageOutcome}
            />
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

        {!isPvp && playerIsWhite !== null && !gameOver && !gameEnding && (
          <div
            className={`absolute top-3 right-3 flex flex-wrap justify-end items-center gap-2 max-w-[calc(100%-1.5rem)] ${fade}`}
          >
            {hintPending && (
              <div className="w-4 h-4 border-2 border-white/60 border-t-transparent rounded-full animate-spin" />
            )}
            {canUndo && (
              <button
                onClick={undoMove}
                disabled={botThinking}
                className="bg-black/65 text-white border border-white/30 rounded-full px-[clamp(8px,2.2vmin,20px)] py-[clamp(4px,1vmin,8px)] text-[clamp(10px,2.5vmin,13px)] tracking-wider cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ fontFamily: "'Exo 2', sans-serif" }}
              >
                ↶ Undo
              </button>
            )}
            <button
              onClick={toggleHint}
              className={`rounded-full px-[clamp(8px,2.2vmin,20px)] py-[clamp(4px,1vmin,8px)] text-[clamp(10px,2.5vmin,13px)] tracking-wider cursor-pointer border ${
                hintShown
                  ? "bg-[#3b82f6]/80 text-white border-[#3b82f6]"
                  : "bg-black/65 text-white/80 border-white/30"
              }`}
              style={{ fontFamily: "'Exo 2', sans-serif" }}
            >
              {hintShown ? "Hide hint" : "Show hint"}
            </button>
          </div>
        )}

        {}
        {isPvp && !gameOver && !gameEnding && (
          <div
            className={`absolute top-3 right-3 flex flex-wrap justify-end items-center gap-2 max-w-[calc(100%-1.5rem)] ${fade}`}
          >
            <button
              onClick={offerDraw}
              disabled={drawOfferSent}
              className="rounded-full px-[clamp(8px,2.2vmin,20px)] py-[clamp(4px,1vmin,8px)] text-[clamp(10px,2.5vmin,13px)] tracking-wider cursor-pointer border bg-black/65 text-white/80 border-white/30 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ fontFamily: "'Exo 2', sans-serif" }}
            >
              {drawOfferSent ? "Draw offered…" : "Offer draw"}
            </button>
            {confirmResign ? (
              <>
                <span
                  className="text-[11px] sm:text-[13px] text-white/90"
                  style={{ fontFamily: "'Exo 2', sans-serif" }}
                >
                  Resign?
                </span>
                <button
                  onClick={() => {
                    setConfirmResign(false);
                    resign();
                  }}
                  className="rounded-full px-[clamp(8px,2vmin,16px)] py-[clamp(4px,1vmin,8px)] text-[clamp(10px,2.5vmin,13px)] tracking-wider cursor-pointer border bg-[#7f1d1d]/80 text-white border-[#ef4444]/50"
                  style={{ fontFamily: "'Exo 2', sans-serif" }}
                >
                  Yes
                </button>
                <button
                  onClick={() => setConfirmResign(false)}
                  className="rounded-full px-[clamp(8px,2vmin,16px)] py-[clamp(4px,1vmin,8px)] text-[clamp(10px,2.5vmin,13px)] tracking-wider cursor-pointer border bg-black/65 text-white/80 border-white/30"
                  style={{ fontFamily: "'Exo 2', sans-serif" }}
                >
                  No
                </button>
              </>
            ) : (
              <button
                onClick={() => setConfirmResign(true)}
                className="rounded-full px-[clamp(8px,2.2vmin,20px)] py-[clamp(4px,1vmin,8px)] text-[clamp(10px,2.5vmin,13px)] tracking-wider cursor-pointer border bg-[#7f1d1d]/80 text-white border-[#ef4444]/50"
                style={{ fontFamily: "'Exo 2', sans-serif" }}
              >
                Resign
              </button>
            )}
          </div>
        )}

        {}
        {incomingDrawOffer && !gameOver && (
          <div className="absolute top-16 left-0 right-0 flex justify-center z-20 pointer-events-none">
            <div
              className="pointer-events-auto flex items-center gap-3 px-5 py-3 rounded-lg border border-[#2a1a0c] text-[#f4e7c9]"
              style={{
                fontFamily: "'Grenze Gotisch', serif",
                background: "linear-gradient(#6f4d27, #4a3117)",
                boxShadow:
                  "inset 0 1px 0 rgba(255,220,150,0.25), 0 4px 12px rgba(0,0,0,0.5)",
              }}
            >
              <span className="text-[15px]">Opponent offers a draw</span>
              <button
                onClick={() => respondDraw(true)}
                className="rounded-md px-3 py-1 text-[13px] bg-[#15803d]/80 text-white border border-[#4ade80]/40 cursor-pointer"
                style={{ fontFamily: "'Exo 2', sans-serif" }}
              >
                Accept
              </button>
              <button
                onClick={() => respondDraw(false)}
                className="rounded-md px-3 py-1 text-[13px] bg-black/50 text-white/80 border border-white/30 cursor-pointer"
                style={{ fontFamily: "'Exo 2', sans-serif" }}
              >
                Decline
              </button>
            </div>
          </div>
        )}

        {}
        {notice && (
          <div className="absolute top-14 left-0 right-0 flex justify-center z-20 pointer-events-none">
            <span
              className="px-4 py-1.5 rounded-md bg-black/70 text-white/90 text-[13px]"
              style={{ fontFamily: "'Exo 2', sans-serif" }}
            >
              {notice}
            </span>
          </div>
        )}

        {cameraMoved && !gameEnding && (
          <div
            className={`absolute bottom-3 left-0 right-0 flex justify-center pointer-events-none ${fade}`}
          >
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
      {showNames && (
        <div className="w-full flex justify-center mt-1.5">
          <div className="w-full max-w-[80vh] min-[1400px]:max-w-[1400px] flex items-center justify-between gap-3">
            <span className="text-[17px] font-bold" style={{ fontFamily: "'Roboto', sans-serif" }}>
              {user!.username}
            </span>
            {clockReady && <TimerChip time={myTime} active={myActive} />}
          </div>
        </div>
      )}
    </div>
  );
}
