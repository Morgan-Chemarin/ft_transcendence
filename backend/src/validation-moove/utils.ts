import { Board, Color, PieceType, Piece, MoveAction } from "./types";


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

/*
	This function aims to translate moveAction into UCI,
	the UCI format uses letters (a–h) for columns and numbers (1–8) for rows.
*/

export function moveToUCI(move: MoveAction): string {
	const letters = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
	
	const fromCol = letters[move.from.col];
	const toCol = letters[move.to.col];
	const fromRow = String(8 - move.from.row);
	const toRow = String(8 - move.to.row);
	
	const promotion = move.promotion ? move.promotion : '';

	return `${fromCol}${fromRow}${toCol}${toRow}${promotion}`;
}