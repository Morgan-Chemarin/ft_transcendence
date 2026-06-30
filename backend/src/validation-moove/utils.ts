import { Board, Color, PieceType } from "./types";

// The createInitialBoard function aims to generate the starting state of a chess game in the form of a one-dimensional array of 64 squares.
// The table contains 32 objects representing the pieces correctly placed at the ends, and 32 null cells in the center.

export function createInitialBoard(): Board
{
	const board: Board = Array(64).fill(null);
	const initialSetup = [
		'r','n','b','q','k','b','n','r',
		'p','p','p','p','p','p','p','p',
		...Array(32).fill(null),
		'P','P','P','P','P','P','P','P',
		'R','N','B','Q','K','B','N','R'
	];
	for (let i = 0; i < 64; i++)
	{
		const char = initialSetup[i];
		if (char)
		{
			board[i] = {
				type: char.toLowerCase() as PieceType,
				color: char === char.toUpperCase() ? Color.WHITE : Color.BLACK
			};
		}
	}
	return board;
}