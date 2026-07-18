import React, { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useSocket } from "../context/SocketContext";
import { useChessGame } from "../babylon/useChessGame";

interface ReplayData {
  fen: string[];
  moves: string[];
  whiteUsername: string;
  blackUsername: string;
  result: string;
}

// Wood-and-parchment button matching the tavern theme used across the game UI.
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

// Stable references so the replay hook's effect doesn't re-run while loading.
const EMPTY: string[] = [];

const navBtnStyle: React.CSSProperties = {
  fontSize: "clamp(10px, 2.6vmin, 13px)",
  padding: "clamp(2px, 0.7vmin, 5px) clamp(6px, 1.7vmin, 12px)",
};
const cornerBtnStyle: React.CSSProperties = {
  fontSize: "clamp(10px, 2.8vmin, 14px)",
  padding: "clamp(3px, 0.9vmin, 6px) clamp(8px, 2vmin, 16px)",
};

export const ReplayPage = () => {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const { socket } = useSocket();
  const [replayData, setReplayData] = useState<ReplayData | null>(null);
  const [replayError, setReplayError] = useState<string | null>(null);
  const [currentMoveIndex, setCurrentMoveIndex] = useState<number>(0);
  const windowRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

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

  const { canvasRef } = useChessGame({
    mode: "replay",
    fens: replayData?.fen ?? EMPTY,
    moves: replayData?.moves ?? EMPTY,
    index: currentMoveIndex,
  });

  useEffect(() => {
    if (!socket || !gameId) return;

    const parsedGameId = Number(gameId);
    if (!Number.isInteger(parsedGameId) || parsedGameId <= 0) {
      setReplayError("Invalid replay ID");
      return;
    }

    const onReplayData = (data: ReplayData) => {
      setReplayError(null);
      setReplayData(data);
      setCurrentMoveIndex(0);
    };

    const onReplayError = (data: { message?: string }) => {
      setReplayData(null);
      setReplayError(data.message ?? "Unable to load the replay.");
    };

    socket.on('game.replay_data', onReplayData);
    socket.on('game.replay_error', onReplayError);
    socket.emit('game.replay_request', { gameId: parsedGameId });

    return () => {
      socket.off('game.replay_data', onReplayData);
      socket.off('game.replay_error', onReplayError);
    };
  }, [socket, gameId]);

  const maxIndex = replayData ? replayData.fen.length - 1 : 0;

  const firstMove = () => setCurrentMoveIndex(0);
  const prevMove = () => setCurrentMoveIndex((i) => Math.max(i - 1, 0));
  const nextMove = () => setCurrentMoveIndex((i) => Math.min(i + 1, maxIndex));
  const lastMove = () => setCurrentMoveIndex(maxIndex);

  return (
    <div className="h-screen bg-[#1a1a1a] text-white flex flex-col items-center p-5">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Exo+2:wght@600&family=Grenze+Gotisch:wght@400;600;700&family=Roboto:wght@400;500&display=swap');
        @keyframes cm-rise {
          from { opacity: 0; transform: translateY(28px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      <div className="w-full max-w-[80vh] min-[1900px]:max-w-[1400px] flex justify-between items-center mb-4">
        <TavernButton onClick={() => navigate(-1)} style={cornerBtnStyle}>
          ← Back
        </TavernButton>
        <div className="text-center" style={{ fontFamily: "'Grenze Gotisch', serif" }}>
          <h2 className="text-lg sm:text-2xl font-bold text-[#e2d0a4]" style={{ letterSpacing: "0.03em" }}>
            {replayData ? `${replayData.whiteUsername} vs ${replayData.blackUsername}` : "Replay"}
          </h2>
          <span className="text-xs sm:text-sm text-[#c9a84c]/70">
            {replayData ? `Result: ${replayData.result}` : "Loading…"}
          </span>
        </div>
        <div className="w-20" />
      </div>

      <div ref={windowRef} className={`relative w-full max-w-[80vh] aspect-square min-[1900px]:max-w-[1400px] min-[1900px]:aspect-auto min-[1900px]:h-[78vh] rounded-lg overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.6)] bg-[#1a1a1a]${controlsHidden ? " cursor-none" : ""}`}>
        <canvas ref={canvasRef} className="w-full h-full block touch-none" />
        {!replayData && !replayError && (
          <div
            className="absolute inset-0 flex items-center justify-center bg-black/60 text-[#d4b483]"
            style={{ fontFamily: "'Grenze Gotisch', serif", fontWeight: 600 }}
          >
            Loading archive over WebSocket...
          </div>
        )}

        {replayError && (
          <div
            className="absolute inset-0 flex items-center justify-center p-6 text-center"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(10,6,2,0.82) 0%, rgba(0,0,0,0.93) 100%)",
            }}
          >
            <div
              className="flex flex-col items-center gap-5 max-w-md rounded-xl border-4 border-[#3d2b18] px-10 py-8"
              style={{
                fontFamily: "'Grenze Gotisch', serif",
                background:
                  "radial-gradient(120% 120% at 50% 0%, #2e2016 0%, #1a1208 100%)",
                boxShadow:
                  "inset 0 0 30px rgba(0,0,0,0.5), 0 0 80px rgba(100,70,20,0.2), 0 20px 60px rgba(0,0,0,0.8)",
                animation: "cm-rise 0.5s cubic-bezier(0.22,1,0.36,1) both",
              }}
            >
              <div className="flex items-center gap-3">
                <span className="text-[22px] text-[#c9a84c]">⚜</span>
                <h3
                  className="text-[28px] leading-none text-[#d4b483]"
                  style={{ fontWeight: 700, textShadow: "0 1px 0 rgba(0,0,0,0.5)" }}
                >
                  Replay unavailable
                </h3>
                <span className="text-[22px] text-[#c9a84c]">⚜</span>
              </div>
              <div className="h-px w-40 bg-[#c9a84c]/30" />
              <p
                className="text-[15px] text-[#d4b483]/70"
                style={{ fontFamily: "'Exo 2', sans-serif" }}
              >
                {replayError}
              </p>
              <TavernButton
                type="button"
                onClick={() => navigate("/dashboard", { replace: true })}
                className="px-6 py-2 text-[17px]"
              >
                ← Back to the dashboard
              </TavernButton>
            </div>
          </div>
        )}

        <TavernButton
          onClick={toggleFullscreen}
          style={cornerBtnStyle}
          className={`absolute top-2 left-2 sm:top-3 sm:left-3 z-30 ${fade}`}
        >
          {isFullscreen ? "⤢ Exit" : "⛶ Fullscreen"}
        </TavernButton>

        <div
          className={`absolute bottom-1 sm:bottom-2 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center rounded-lg border-2 border-[#3d2b18] ${fade}`}
          style={{
            background: "linear-gradient(160deg, #2e2016 0%, #1a1208 100%)",
            boxShadow:
              "0 4px 16px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,220,150,0.08)",
            gap: "clamp(2px, 0.9vmin, 8px)",
            padding: "clamp(3px, 0.9vmin, 8px)",
          }}
        >
          <TavernButton onClick={firstMove} disabled={currentMoveIndex === 0} style={navBtnStyle}>
            ⏪
          </TavernButton>
          <TavernButton onClick={prevMove} disabled={currentMoveIndex === 0} style={navBtnStyle}>
            ◀
          </TavernButton>

          <span
            className="text-center text-[#e2d0a4] tabular-nums"
            style={{ fontFamily: "'Grenze Gotisch', serif", fontWeight: 700,
              fontSize: "clamp(11px, 3vmin, 17px)", minWidth: "clamp(40px, 11vmin, 64px)",
            }}
          >
            {currentMoveIndex} / {maxIndex}
          </span>

          <TavernButton onClick={nextMove} disabled={currentMoveIndex === maxIndex} style={navBtnStyle}>
            ▶
          </TavernButton>
          <TavernButton onClick={lastMove} disabled={currentMoveIndex === maxIndex} style={navBtnStyle}>
            ⏩
          </TavernButton>
        </div>
      </div>
    </div>
  );
};