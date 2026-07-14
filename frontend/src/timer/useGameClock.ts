import { useState, useEffect, useRef } from 'react';

declare global
{
	interface Window {
	socket: any;
	}
}

interface GameState
{
	gameId: string;
	whiteTimeMs: number;
	blackTimeMs: number;
	turnStartedAt: number;
	activeColor: 'w' | 'b';
}

export const useGameClock = () => {
	const [whiteTime, setWhiteTime] = useState<number>(0);
 	const [blackTime, setBlackTime] = useState<number>(0);
	const [activeColor, setActiveColor] = useState<'w' | 'b' | null>(null);
  
	const gameStateRef = useRef<GameState | null>(null);
	const timeoutClaimedRef = useRef<boolean>(false);

	useEffect(() => {
		const socket = window.socket;
		if (!socket)
		{
			console.warn("Global socket not found in window.socket");
			return;
		}

	const handleSync = (data: GameState) => {
		gameStateRef.current = data;
		setWhiteTime(data.whiteTimeMs);
		setBlackTime(data.blackTimeMs);
		setActiveColor(data.activeColor);
		if (data.whiteTimeMs > 0 && data.blackTimeMs > 0)
		{
			timeoutClaimedRef.current = false;
		}
	};

	socket.on('board_update', handleSync);
	socket.on('game_reconnected', handleSync);

	return () => {
		socket.off('board_update', handleSync);
		socket.off('game_reconnected', handleSync);
	};
	}, []);

	useEffect(() => {
		const interval = setInterval(() => {
		const state = gameStateRef.current;
		if (!state || !state.turnStartedAt)
			return;

		const elapsed = Date.now() - state.turnStartedAt;

		if (state.activeColor === 'w')
		{
			const remaining = Math.max(0, state.whiteTimeMs - elapsed);
			setWhiteTime(remaining);
			if (remaining === 0 && !timeoutClaimedRef.current)
			{
				timeoutClaimedRef.current = true;
				window.socket?.emit("claim_timeout", { gameId: state.gameId });
			}
		}
		else if (state.activeColor === 'b')
		{
			const remaining = Math.max(0, state.blackTimeMs - elapsed);
			setBlackTime(remaining);

			if (remaining === 0 && !timeoutClaimedRef.current)
			{
				timeoutClaimedRef.current = true;
				window.socket?.emit("claim_timeout", { gameId: state.gameId });
			}
		}
	}, 50);

	return () => clearInterval(interval);
	}, []);

	return { whiteTime, blackTime, activeColor };
};
