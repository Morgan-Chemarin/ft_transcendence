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
