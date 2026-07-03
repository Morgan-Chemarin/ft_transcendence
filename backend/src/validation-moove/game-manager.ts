import { Board, GameState, MoveAction, PieceType, Position, Color, MoveResponse } from './types';
import { moveToUCI } from './utils';
import { isValidMove } from './validation';

export function processMove(gameSate: GameState, move: MoveAction): MoveResponse {
	const uci = moveToUCI(move);

	if (!isValidMove(gameSate, move))
	{
		return {
				fen :"",
				uci : uci,
				status: 'invalid'
		}
	}
}