import { isMoveCoherent } from './validation';
import { createInitialBoard } from './utils';
import { GameState, MoveAction, Color } from './types';

describe('Validation des mouvements - Phase 1 (isMoveCoherent)', () => {
	let gameState: GameState;

	beforeEach(() => {
		// Avant chaque test, on initialise un GameState tout neuf avec le plateau de départ
		gameState = {
			board: createInitialBoard(),
			turn: Color.WHITE, // C'est aux blancs de jouer
			castling: { wK: true, wQ: true, bK: true, bQ: true },
			enPassantTarget: null,
			halfMoveClock: 0,
			fullMoveClock: 1,
		};
	});

	it('Devrait accepter un coup valide (ex: Pion blanc de E2 vers E4)', () => {
		const move: MoveAction = {
			from: { row: 6, col: 4 }, // E2 (Ligne 6, colonne 4 dans ton tableau)
			to: { row: 4, col: 4 }    // E4
		};
		// On s'attend à ce que la fonction renvoie "true"
		expect(isMoveCoherent(gameState, move)).toBe(true);
	});

	it('Devrait refuser si la case de depart est vide', () => {
		const move: MoveAction = {
			from: { row: 4, col: 4 }, // Case vide au centre du plateau
			to: { row: 3, col: 4 }
		};
		// On s'attend à ce que la fonction renvoie "false"
		expect(isMoveCoherent(gameState, move)).toBe(false);
	});

	it("Devrait refuser si ce n'est pas au tour du joueur (ex: Pion noir bouge)", () => {
		const move: MoveAction = {
			from: { row: 1, col: 4 }, // E7 (Pion noir)
			to: { row: 3, col: 4 }    // E5
		};
		expect(isMoveCoherent(gameState, move)).toBe(false);
	});

	it("Devrait refuser l'auto-cannibalisme (ex: Tour blanche mange Pion blanc)", () => {
		const move: MoveAction = {
			from: { row: 7, col: 0 }, // A1 (Tour blanche)
			to: { row: 6, col: 0 }    // A2 (Pion blanc devant elle)
		};
		expect(isMoveCoherent(gameState, move)).toBe(false);
	});

	it('Devrait refuser des coordonnees hors du plateau', () => {
		const move: MoveAction = {
			from: { row: -1, col: 4 }, // Ligne invalide
			to: { row: 4, col: 4 }
		};
		expect(isMoveCoherent(gameState, move)).toBe(false);
	});
});