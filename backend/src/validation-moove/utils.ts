import { Board, Color, PieceType, Piece } from "./types";


export function createInitialBoard(): Board {
	const board: Board = [];
	const initial = [
		'rnbqkbnr',
		'pppppppp',
		'........',
		'........',
		'........',
		'........',
		'PPPPPPPP',
		'RNBQKBNR'
	];
	for (let row = 0; row < 8; row++) {
		const currentRow: (Piece | null)[] = [];
		for (let col = 0; col < 8; col++) {
			const char = initial[row][col];
			if (char === '.') {
				currentRow.push(null);
			} else {
				currentRow.push({
					type: char.toLowerCase() as PieceType,
					color: char === char.toUpperCase() ? Color.WHITE : Color.BLACK
				});
			}
		}
		board.push(currentRow);
	}
	return board;
}