import React, { createContext, useContext, useEffect, useState, useRef } from "react";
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
	const pathnameRef = useRef(location.pathname);
  pathnameRef.current = location.pathname;

	const [activeGame, setActiveGame] = useState<ActiveGame | null>(null);

	useEffect(() => {
		if (!socket) {
			setActiveGame(null);
			return;
		}

		const recoverActiveGame = () => socket.emit("game_recover");

		//  nouvelle partie active 
		const handleGameStart = (data: {gameId: Number; whiteId: number}) => {
			setActiveGame({ gameId: data.gameId, whiteId: data.whiteId });
		};

		/*
			A player who dropped out of an ongoing game is sent back to its board on
			reconnection. This has to live above the routes: the game page listens to
			game_reconnected too, but only once it is mounted, so it cannot bring back a
			player who is sitting on another page.
		*/
		// reconnexion au server f5, plus de wifi
		const handleGameReconnected = (data: { gameId: number; whiteId: number }) => {
			setActiveGame({ gameId: data.gameId, whiteId: data.whiteId });

      const target = `/game/${data.gameId}`;
      if (pathnameRef.current !== target)
      	navigate(target, { state: { whiteId: data.whiteId } });
    };

		// parti terminé
    const handleGameOver = () => setActiveGame(null);

    // parti annulé
    const handleGameCancelled = () => setActiveGame(null);


		socket.on("connect", recoverActiveGame);
    socket.on("game_start", handleGameStart);
		socket.on("game_reconnected", handleGameReconnected);
    socket.on("game_over", handleGameOver);
    socket.on("game_cancelled", handleGameCancelled);

		if (socket.connected) recoverActiveGame();

		return () => {
			socket.off("connect", recoverActiveGame);
			socket.off("game_start", handleGameStart);
			socket.off("game_reconnected", handleGameReconnected);
    	socket.off("game_over", handleGameOver);
    	socket.off("game_cancelled", handleGameCancelled);
		}

	}, [socket, navigate]);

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


  /*
    A player who dropped out of an ongoing game is sent back to its board on
    reconnection. This has to live above the routes: the game page listens to
    game_reconnected too, but only once it is mounted, so it cannot bring back a
    player who is sitting on another page.
  */
  // useEffect(() => {
  //   if (!socket) return;
  //   const onGameReconnected = (data: { gameId: number; whiteId: number }) => {
  //     const target = `/game/${data.gameId}`;
  //     if (pathnameRef.current === target) return; // already there, let the page sync
  //     navigate(target, { state: { whiteId: data.whiteId } });
  //   };
  //   socket.on("game_reconnected", onGameReconnected);
  //   return () => {
  //     socket.off("game_reconnected", onGameReconnected);
  //   };
  // }, [socket, navigate]);
