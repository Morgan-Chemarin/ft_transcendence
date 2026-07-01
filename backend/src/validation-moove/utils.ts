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

/*
	The purpose of this function is to create a copy of the board (a deep copy). In JavaScript/TypeScript,
	arrays and objects are passed by reference rather than by value. To work around this, cloneBoard uses a nested
	loop employing the .map() method and the spread operator (...).
*/

export function cloneBoard(board: Board): Board{
	return board.map(row => row.map(piece => piece ? { ...piece } : null));
}