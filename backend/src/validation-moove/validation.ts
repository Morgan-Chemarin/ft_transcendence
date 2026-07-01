import { Board, GameState, MoveAction, PieceType, Position, Color } from './types';
import { cloneBoard } from './utils';

/*
	This function checks whether a move is valid: it verifies that the coordinates are within the grid,
	that the starting square contains a piece, that the piece belongs to the player whose turn it is,
	and that the player is not attempting to move to the square they currently occupy.
*/

export function isMoveCoherent(gameState: GameState, move: MoveAction): boolean {
	if (move.from.row < 0 || move.from.row > 7 || move.from.col < 0 || move.from.col > 7 ||
		move.to.row < 0 || move.to.row > 7 || move.to.col < 0 || move.to.col > 7)
		return false;
	
	const pieceToMove = gameState.board[move.from.row][move.from.col];
	const target = gameState.board[move.to.row][move.to.col];

	if (!pieceToMove)
		return false;
	if (pieceToMove.color !== gameState.turn)
		return false;
	if (target && target.color === pieceToMove.color)
		return false;
	if (move.from.row === move.to.row && move.from.col === move.to.col)
		return false;
	return true;
}

// This function checks whether the diagonals for bishop, knight, and queen pieces are valid.

function isPathClear(board: Board, from: Position, to: Position): boolean {
	const rowDirection = Math.sign(to.row - from.row);
	const colDirection = Math.sign(to.col - from.col);

	let currentRow = from.row + rowDirection;
	let currentCol = from.col + colDirection;

	while (currentRow !== to.row || currentCol !== to.col)
	{
		if (board[currentRow][currentCol] !== null)
				return false;
		currentCol += colDirection;
		currentRow += rowDirection;
	}
	return true;
}

/*
	The pawn has three distinct moves:
		- Advance one square: Only if the destination square is empty
		- Advance two squares: Only if it is on its starting rank and the two squares in front of it are empty
		- Capture diagonally: Only if an opponent's piece is there
	White moves up towards 0 and Black moves down towards 7; the direction depends on the color
*/

function isPawnPseudoLegal(gameState: GameState, move: MoveAction): boolean {
	const piece = gameState.board[move.from.row][move.from.col]!;
	const rowDiff = move.to.row - move.from.row;
	const colDiff = move.to.col - move.from.col;
	const colAbs = Math.abs(colDiff);
	const direction = piece.color === Color.WHITE ? -1 : 1;
	const startRow = piece.color === Color.WHITE ? 6 : 1;

	if (colDiff === 0 && rowDiff === direction)
	{
		if (gameState.board[move.to.row][move.to.col] === null)
			return true;
	}
	if (colDiff === 0 && rowDiff === direction * 2 && move.from.row === startRow)
	{
		const intermediateRaw = move.from.row + direction;
		if (gameState.board[intermediateRaw][move.to.col] === null 
			&& gameState.board[move.to.row][move.to.col] === null)
			return true;
	}
	if (colAbs === 1 && rowDiff === direction)
	{
		const target = gameState.board[move.to.row][move.to.col];
		if (target !== null)
			return true;
		// todo: en passant
	}
	return false;
}

/*
	This function verifies that the move complies solely with the piece's geometry and physics,
	without regard for the King's safety status.
*/

export function isPseudoLegalMove(gameState: GameState, move: MoveAction): boolean {
	const piece = gameState.board[move.from.row][move.from.col]!;
	const rowDiff = move.to.row - move.from.row;
	const colDiff = move.to.col - move.from.col;
	const rowAbs = Math.abs(rowDiff);
	const colAbs = Math.abs(colDiff);

	switch (piece.type)
	{
		case PieceType.PAWN:
			return isPawnPseudoLegal(gameState, move);
			return false;

		case PieceType.KNIGHT:
			if ((rowAbs === 2 && colAbs === 1) || (rowAbs === 1 && colAbs === 2)) {
				return true;
			}
			return false;

		case PieceType.BISHOP:
			if (Math.abs(move.to.row - move.from.row) !== Math.abs(move.to.col - move.from.col)) return false;
			return isPathClear(gameState.board, move.from, move.to);

		case PieceType.ROOK:
			if (move.to.row !== move.from.row && move.to.col !== move.from.col) return false;
			return isPathClear(gameState.board, move.from, move.to)
		
		case PieceType.QUEEN:
			const isDiagonal = Math.abs(move.to.row - move.from.row) === Math.abs(move.to.col - move.from.col);
			const isStraight = move.to.row === move.from.row || move.to.col === move.from.col;
			if (!isDiagonal && !isStraight) return false;
			return isPathClear(gameState.board, move.from, move.to)
		
		case PieceType.KING:
			if (rowAbs <= 1 && colAbs <= 1)
					return true;
			// todo : castling
			return false;

		default:
			return false;
	}
}

/*
	In this function, a clone of the board is created, and the king belonging to the player
	whose turn it is is located. Then, the isSquareAttacked function is called for the king's square.
*/

function isKingInCheckAfterMove(gameState: GameState, move: MoveAction): boolean {
	const simulatedBoard = cloneBoard(gameState.board);
	const pieceToMove = simulatedBoard[move.from.row][move.from.col];

	simulatedBoard[move.to.row][move.to.col] = pieceToMove;
	simulatedBoard[move.from.row][move.from.col] = null;

	let kingPosition: Position | null = null;
	for (let r = 0; r < 8; r++)
	{
		for (let c = 0; c < 8; c++)
		{
			const piece = simulatedBoard[r][c];
			if (piece && piece.type === PieceType.KING && piece.color === gameState.turn)
			{
				kingPosition = { row: r, col: c};
				break;
			}
		}
		if (kingPosition)
			break;
	}
	if (!kingPosition)
		return false;

	// todo: isSquareAttacked
}