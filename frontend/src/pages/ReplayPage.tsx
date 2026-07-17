import { useEffect, useRef, useState } from "react";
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

// Stable references so the replay hook's effect doesn't re-run while loading.
const EMPTY: string[] = [];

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
      <div className="w-full max-w-[80vh] flex justify-between items-center mb-4">
        <button onClick={() => navigate(-1)} className="px-4 py-2 border border-white/30 rounded hover:bg-white/10">
          ← Back
        </button>
        <div className="text-center">
          <h2 className="text-xl font-bold">
            {replayData ? `${replayData.whiteUsername} vs ${replayData.blackUsername}` : "Replay"}
          </h2>
          <span className="text-sm text-gray-400">
            {replayData ? `Result: ${replayData.result}` : "Loading…"}
          </span>
        </div>
        <div className="w-20" />
      </div>

      <div ref={windowRef} className={`relative w-full max-w-[80vh] aspect-square rounded-lg overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.6)] bg-[#1a1a1a]${controlsHidden ? " cursor-none" : ""}`}>
        <canvas ref={canvasRef} className="w-full h-full block touch-none" />
        {!replayData && !replayError && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white">
            Loading archive over WebSocket...
          </div>
        )}

        {replayError && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/75 p-6 text-center text-white">
            <div className="max-w-md rounded-2xl border border-white/15 bg-slate-950/90 p-6 shadow-2xl">
              <h3 className="text-lg font-semibold">Replay Not Available</h3>
              <p className="mt-3 text-sm text-gray-300">{replayError}</p>
              <div className="mt-5 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate("/dashboard", { replace: true })}
                  className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400"
                >
                  Back to the dashboard
                </button>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="rounded-lg border border-white/20 px-4 py-2 text-sm font-medium text-white hover:bg-white/10"
                >
                  Try again
                </button>
              </div>
            </div>
          </div>
        )}

        <button onClick={toggleFullscreen} className={`absolute top-3 right-3 z-30 px-4 py-2 border border-white/30 rounded bg-black/40 hover:bg-white/10 ${fade}`}>
          {isFullscreen ? "⤢ Exit" : "⛶ Fullscreen"}
        </button>

        <div className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center gap-4 bg-black/60 p-4 rounded-xl border border-white/20 ${fade}`}>
          <button onClick={firstMove} disabled={currentMoveIndex === 0} className="px-4 py-2 rounded bg-[#3d2b18] hover:bg-[#6b4a25] disabled:opacity-50 transition-colors">
            ⏪
          </button>
          <button onClick={prevMove} disabled={currentMoveIndex === 0} className="px-4 py-2 rounded bg-[#3d2b18] hover:bg-[#6b4a25] disabled:opacity-50 transition-colors">
            ◀
          </button>

          <span className="font-mono text-lg min-w-[80px] text-center">
            {currentMoveIndex} / {maxIndex}
          </span>

          <button onClick={nextMove} disabled={currentMoveIndex === maxIndex} className="px-4 py-2 rounded bg-[#3d2b18] hover:bg-[#6b4a25] disabled:opacity-50 transition-colors">
            ▶
          </button>
          <button onClick={lastMove} disabled={currentMoveIndex === maxIndex} className="px-4 py-2 rounded bg-[#3d2b18] hover:bg-[#6b4a25] disabled:opacity-50 transition-colors">
            ⏩
          </button>
        </div>
      </div>
    </div>
  );
};