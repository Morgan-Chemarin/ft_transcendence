import { Board, Color, PieceType, Piece, MoveAction, GameState} from "./types";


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

/*
	This function converts the gameState into FEN format, the FEN string consists of six parts:
		- Piece placement from White's perspective
		- "w" if it is White's turn, "b" if it is Black's turn
		- Available castling rights
		- Square for a possible *en passant* capture
		- Half-move clock
		- Full-move number
*/

export function gameSateToFen(gameState: GameState): string {
	let FENBoard = '';

	for (let r = 0; r < 8; r++)
	{
		let emptyCount = 0;
		for (let c = 0; c < 8; c++)
		{
			const piece = gameState.board[r][c];
			if (piece)
			{
				if (emptyCount > 0)
				{
					FENBoard += emptyCount;
					emptyCount = 0;
				}
				FENBoard += piece.color === 'w' ? piece.type.toUpperCase() : piece.type;
			}
			else
				emptyCount++;
		}
		if (emptyCount > 0)
			FENBoard += emptyCount;
		if (r < 7)
			FENBoard += '/';
	}
	const turn = gameState.turn;
	let castling = '';
	if (gameState.castling.wK)
		castling += 'K';
	if (gameState.castling.wQ)
		castling += 'Q';
	if (gameState.castling.bK)
		castling += 'k';
	if (gameState.castling.bQ)
		castling += 'q';
	if (castling === '')
		castling = '-';
	let ep = '-';
	if (gameState.enPassantTarget)
	{
		const letters = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
		ep = letters[gameState.enPassantTarget.col] + (8 - gameState.enPassantTarget.row);
	}
	return `${FENBoard} ${turn} ${castling} ${ep} ${gameState.halfMoveClock} ${gameState.fullMoveClock}`;
}