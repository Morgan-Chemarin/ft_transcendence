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

	useEffect(() => {
		const socket = window.socket;
		if (!socket)
		{
			console.warn("Global socket not found in window.socket");
			return;
		}
	}
};