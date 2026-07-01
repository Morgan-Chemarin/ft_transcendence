import { Board, GameState, MoveAction, Position } from './types';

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