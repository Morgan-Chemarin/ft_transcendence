import { useEffect, useState } from "react";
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

const DEFAULT_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export const ReplayPage = () => {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const { socket } = useSocket();
  const [replayData, setReplayData] = useState<ReplayData | null>(null);
  const [currentMoveIndex, setCurrentMoveIndex] = useState<number>(0);

  const currentFen = replayData?.fen[currentMoveIndex] ?? DEFAULT_FEN;

  const { canvasRef } = useChessGame({
    mode: "replay",
    initialFen: currentFen,
  });

  useEffect(() => {
    if (!socket || !gameId) return;

    const onReplayData = (data: ReplayData) => {
      setReplayData(data);
      setCurrentMoveIndex(0);
    };

    socket.on('game.replay_data', onReplayData);
    socket.emit('game.replay_request', { gameId: Number(gameId) });

    return () => {
      socket.off('game.replay_data', onReplayData);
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

      <div className="relative w-full max-w-[80vh] aspect-square rounded-lg overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.6)]">
        <canvas ref={canvasRef} className="w-full h-full block touch-none" />
        {!replayData && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white">
            Loading archive over WebSocket...
          </div>
        )}
      </div>
      <div className="mt-6 flex items-center justify-center gap-4 bg-black/60 p-4 rounded-xl border border-white/20 w-full max-w-[80vh]">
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
  );
};