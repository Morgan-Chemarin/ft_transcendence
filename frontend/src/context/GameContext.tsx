import React, { createContext, useContext, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useSocket } from "./SocketContext";

export type ActiveGame = {
	gameId: number;
	whiteId: number;
};

interface GameContextType {
	activeGame: ActiveGame | null;
}

const GameContext = createContext<GameContextType | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
	const { socket } = useSocket();
	const navigate = useNavigate();
	const location = useLocation();

	const [activeGame, setActiveGame] = useState<ActiveGame | null>(null);

	return (
    <GameContext.Provider value={{ activeGame }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) throw new Error("useGame doit être utilisé dans un GameProvider");
  return context;
}