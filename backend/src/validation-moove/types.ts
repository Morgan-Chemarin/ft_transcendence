export enum Color
{
	WHITE = 'w',
	BLACK = 'b'
}

export enum PieceType
{
	PAWN = 'p',
	KNIGHT = 'n',
	ROOK = 'r',
	BISHOP = 'b',
	KING = 'k',
	QUEEN = 'q',
}

export interface Piece
{
	type: PieceType;
	color: Color;
}

export type Board = (Piece | null)[];