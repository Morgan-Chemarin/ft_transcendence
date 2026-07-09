import { isMoveCoherent, isPseudoLegalMove, isValidMove } from './validation';
import { createInitialBoard, moveToUCI, gameSateToFen, FENToGameState, UCIToMove } from './utils';
import { GameState, MoveAction, Color, PieceType, Board  } from './types';
import { evaluateGameStatus, processMove } from './game-manager';
import { executeMove } from './execute';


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

// Outil pratique pour les tests : Crée un plateau 100% vide
function createEmptyBoard(): Board {
	const board: Board = [];
	for (let i = 0; i < 8; i++) {
		board.push(new Array(8).fill(null));
	}
	return board;
}

describe('Validation des mouvements - Phase 2 (isPseudoLegalMove & isPathClear)', () => {
	let gameState: GameState;

	beforeEach(() => {
		// On part sur un plateau vide pour tester la géométrie isolément
		gameState = {
			board: createEmptyBoard(),
			turn: Color.WHITE,
			castling: { wK: true, wQ: true, bK: true, bQ: true },
			enPassantTarget: null,
			halfMoveClock: 0,
			fullMoveClock: 1,
		};
	});

	describe('Tests de la Tour (Lignes et Colonnes)', () => {
		beforeEach(() => {
			// On place une Tour blanche au centre (D4 -> row: 4, col: 3)
			gameState.board[4][3] = { type: PieceType.ROOK, color: Color.WHITE };
		});

		it('Devrait accepter un mouvement horizontal avec un chemin libre', () => {
			const move: MoveAction = { from: { row: 4, col: 3 }, to: { row: 4, col: 7 } }; // Va en H4
			expect(isPseudoLegalMove(gameState, move)).toBe(true);
		});

		it('Devrait accepter un mouvement vertical avec un chemin libre', () => {
			const move: MoveAction = { from: { row: 4, col: 3 }, to: { row: 0, col: 3 } }; // Va en D8
			expect(isPseudoLegalMove(gameState, move)).toBe(true);
		});

		it('Devrait refuser un mouvement diagonal pour une Tour', () => {
			const move: MoveAction = { from: { row: 4, col: 3 }, to: { row: 6, col: 5 } };
			expect(isPseudoLegalMove(gameState, move)).toBe(false);
		});

		it('Devrait refuser le mouvement si une pièce bloque le chemin (Test de isPathClear)', () => {
			// On place un pion sur le chemin (D6 -> row: 2, col: 3)
			gameState.board[2][3] = { type: PieceType.PAWN, color: Color.WHITE };
			const move: MoveAction = { from: { row: 4, col: 3 }, to: { row: 0, col: 3 } }; // Tente d'aller en D8
			
			expect(isPseudoLegalMove(gameState, move)).toBe(false); // Refusé par isPathClear
		});
	});

	describe('Tests du Fou (Diagonales)', () => {
		beforeEach(() => {
			// On place un Fou blanc au centre (D4)
			gameState.board[4][3] = { type: PieceType.BISHOP, color: Color.WHITE };
		});

		it('Devrait accepter un mouvement diagonal parfait', () => {
			const move: MoveAction = { from: { row: 4, col: 3 }, to: { row: 1, col: 6 } }; // Va en G7
			expect(isPseudoLegalMove(gameState, move)).toBe(true);
		});

		it('Devrait refuser un mouvement en ligne droite pour un Fou', () => {
			const move: MoveAction = { from: { row: 4, col: 3 }, to: { row: 4, col: 5 } };
			expect(isPseudoLegalMove(gameState, move)).toBe(false);
		});

		it('Devrait refuser le mouvement si une pièce bloque la diagonale (Test isPathClear)', () => {
			// On bloque avec une pièce adverse
			gameState.board[3][4] = { type: PieceType.KNIGHT, color: Color.BLACK };
			const move: MoveAction = { from: { row: 4, col: 3 }, to: { row: 2, col: 5 } }; 
			
			expect(isPseudoLegalMove(gameState, move)).toBe(false);
		});
	});

	describe('Tests de la Reine (Combinaison Tour + Fou)', () => {
		beforeEach(() => {
			gameState.board[4][3] = { type: PieceType.QUEEN, color: Color.WHITE };
		});

		it('Devrait accepter les lignes droites et les diagonales', () => {
			const moveStraight: MoveAction = { from: { row: 4, col: 3 }, to: { row: 7, col: 3 } };
			const moveDiagonal: MoveAction = { from: { row: 4, col: 3 }, to: { row: 6, col: 1 } };
			
			expect(isPseudoLegalMove(gameState, moveStraight)).toBe(true);
			expect(isPseudoLegalMove(gameState, moveDiagonal)).toBe(true);
		});

		it('Devrait refuser un mouvement qui n\'est ni droit ni diagonal (ex: saut de Cavalier)', () => {
			const move: MoveAction = { from: { row: 4, col: 3 }, to: { row: 2, col: 2 } };
			expect(isPseudoLegalMove(gameState, move)).toBe(false);
		});
	});

	describe('Tests du Cavalier (Mouvement en L)', () => {
		beforeEach(() => {
			gameState.board[4][3] = { type: PieceType.KNIGHT, color: Color.WHITE };
		});

		it('Devrait accepter un saut en L (2 cases av/ar, 1 case côté)', () => {
			const move: MoveAction = { from: { row: 4, col: 3 }, to: { row: 2, col: 4 } };
			expect(isPseudoLegalMove(gameState, move)).toBe(true);
		});

		it('Devrait ignorer isPathClear et sauter au-dessus des pièces', () => {
			// On encercle le cavalier de pions
			gameState.board[3][3] = { type: PieceType.PAWN, color: Color.WHITE };
			gameState.board[3][4] = { type: PieceType.PAWN, color: Color.WHITE };
			gameState.board[4][4] = { type: PieceType.PAWN, color: Color.WHITE };
			
			const move: MoveAction = { from: { row: 4, col: 3 }, to: { row: 2, col: 4 } };
			expect(isPseudoLegalMove(gameState, move)).toBe(true);
		});
	});
	describe('Tests du Roi (Une case dans toutes les directions)', () => {
		beforeEach(() => {
			gameState.board[4][3] = { type: PieceType.KING, color: Color.WHITE };
		});

		it('Devrait accepter un mouvement d\'une case (ex: diagonale ou ligne droite)', () => {
			const moveUp: MoveAction = { from: { row: 4, col: 3 }, to: { row: 3, col: 3 } };
			const moveDiag: MoveAction = { from: { row: 4, col: 3 }, to: { row: 5, col: 4 } };
			
			expect(isPseudoLegalMove(gameState, moveUp)).toBe(true);
			expect(isPseudoLegalMove(gameState, moveDiag)).toBe(true);
		});

		it('Devrait refuser un mouvement de plus d\'une case', () => {
			const move: MoveAction = { from: { row: 4, col: 3 }, to: { row: 2, col: 3 } };
			expect(isPseudoLegalMove(gameState, move)).toBe(false);
		});
	});

	describe('Tests du Pion (La pièce la plus complexe)', () => {
		beforeEach(() => {
			// On place un pion blanc sur sa ligne de départ (Ligne 6)
			gameState.board[6][4] = { type: PieceType.PAWN, color: Color.WHITE }; // E2
			// On place un pion noir sur sa ligne de départ (Ligne 1)
			gameState.board[1][4] = { type: PieceType.PAWN, color: Color.BLACK }; // E7
			// On place un pion blanc au milieu du plateau (Ligne 4)
			gameState.board[4][0] = { type: PieceType.PAWN, color: Color.WHITE }; // A4
		});

		it('Devrait accepter d\'avancer d\'une case si elle est vide', () => {
			// Pion blanc monte (index - 1)
			const moveWhite: MoveAction = { from: { row: 6, col: 4 }, to: { row: 5, col: 4 } };
			expect(isPseudoLegalMove(gameState, moveWhite)).toBe(true);

			// Pion noir descend (index + 1)
			const moveBlack: MoveAction = { from: { row: 1, col: 4 }, to: { row: 2, col: 4 } };
			expect(isPseudoLegalMove(gameState, moveBlack)).toBe(true);
		});

		it('Devrait accepter le double pas uniquement depuis la ligne de départ', () => {
			// Pion blanc E2 -> E4
			const moveWhiteStart: MoveAction = { from: { row: 6, col: 4 }, to: { row: 4, col: 4 } };
			expect(isPseudoLegalMove(gameState, moveWhiteStart)).toBe(true);

			// Pion blanc A4 -> A6 (Déjà avancé, double pas interdit)
			const moveWhiteMid: MoveAction = { from: { row: 4, col: 0 }, to: { row: 2, col: 0 } };
			expect(isPseudoLegalMove(gameState, moveWhiteMid)).toBe(false);
		});

		it('Devrait refuser d\'avancer si une pièce bloque le chemin', () => {
			// On place une pièce devant le pion blanc
			gameState.board[5][4] = { type: PieceType.KNIGHT, color: Color.BLACK };
			
			// Essai d'avancer d'1 case
			const move1: MoveAction = { from: { row: 6, col: 4 }, to: { row: 5, col: 4 } };
			expect(isPseudoLegalMove(gameState, move1)).toBe(false);

			// Essai de double pas (bloqué par la pièce intermédiaire)
			const move2: MoveAction = { from: { row: 6, col: 4 }, to: { row: 4, col: 4 } };
			expect(isPseudoLegalMove(gameState, move2)).toBe(false);
		});

		it('Devrait accepter une capture en diagonale s\'il y a un ennemi', () => {
			// On place un ennemi en diagonale (F3)
			gameState.board[5][5] = { type: PieceType.ROOK, color: Color.BLACK };
			
			const captureMove: MoveAction = { from: { row: 6, col: 4 }, to: { row: 5, col: 5 } };
			expect(isPseudoLegalMove(gameState, captureMove)).toBe(true);
		});

		it('Devrait refuser une capture en diagonale si la case est vide', () => {
			const emptyDiagMove: MoveAction = { from: { row: 6, col: 4 }, to: { row: 5, col: 3 } };
			expect(isPseudoLegalMove(gameState, emptyDiagMove)).toBe(false);
		});
	});
	
	describe('Validation des mouvements - Phase 3 (isValidMove & Simulation)', () => {
	let gameState: GameState;

	beforeEach(() => {
		gameState = {
			board: createEmptyBoard(),
			turn: Color.WHITE,
			castling: { wK: true, wQ: true, bK: true, bQ: true },
			enPassantTarget: null,
			halfMoveClock: 0,
			fullMoveClock: 1,
		};
	});

	it('Devrait interdire de bouger une pièce clouée (Pin)', () => {
		// Le Roi blanc est en E1. Une Tour noire est en E8. Un Cavalier blanc est en E2.
		// Le Cavalier protège le Roi. Il ne DOIT PAS bouger.
		gameState.board[7][4] = { type: PieceType.KING, color: Color.WHITE };   // E1
		gameState.board[6][4] = { type: PieceType.KNIGHT, color: Color.WHITE }; // E2
		gameState.board[0][4] = { type: PieceType.ROOK, color: Color.BLACK };   // E8

		const moveKnight: MoveAction = { from: { row: 6, col: 4 }, to: { row: 5, col: 6 } };
		
		// Le mouvement est Pseudo-Légal...
		expect(isPseudoLegalMove(gameState, moveKnight)).toBe(true);
		// ...mais Absolument Illégal !
		expect(isValidMove(gameState, moveKnight)).toBe(false); 
	});

	it('Devrait interdire au Roi de se suicider', () => {
		// Roi blanc en E1. Fou noir en H4 qui contrôle la diagonale vers E1.
		gameState.board[7][4] = { type: PieceType.KING, color: Color.WHITE }; // E1
		gameState.board[4][7] = { type: PieceType.BISHOP, color: Color.BLACK }; // H4

		// Le Roi essaie d'aller en F2, en plein sur la diagonale du Fou
		const suicidalMove: MoveAction = { from: { row: 7, col: 4 }, to: { row: 6, col: 5 } };
		expect(isValidMove(gameState, suicidalMove)).toBe(false);
	});

	it('Devrait autoriser un coup qui bloque un échec', () => {
		// Roi blanc en E1. Tour noire en E8 (Échec en cours).
		// Fou blanc en A2.
		gameState.board[7][4] = { type: PieceType.KING, color: Color.WHITE };   // E1
		gameState.board[0][4] = { type: PieceType.ROOK, color: Color.BLACK };   // E8
		gameState.board[6][0] = { type: PieceType.BISHOP, color: Color.WHITE }; // A2

		// Le Fou vient se placer en E6 pour bloquer la Tour
		const blockingMove: MoveAction = { from: { row: 6, col: 0 }, to: { row: 2, col: 4 } };
		expect(isValidMove(gameState, blockingMove)).toBe(true);
	});

	it('Devrait autoriser le Roi à capturer la pièce qui le menace (si elle n\'est pas protégée)', () => {
		// Roi blanc en E1. Tour noire en E2 (juste devant lui, Échec en cours).
		gameState.board[7][4] = { type: PieceType.KING, color: Color.WHITE }; // E1
		gameState.board[6][4] = { type: PieceType.ROOK, color: Color.BLACK }; // E2

		// Le Roi mange la Tour (déplacement d'exactement 1 case)
		const captureMove: MoveAction = { from: { row: 7, col: 4 }, to: { row: 6, col: 4 } };
		expect(isValidMove(gameState, captureMove)).toBe(true);
	});
	describe('Validation des mouvements - Phase 4 (Règles Spéciales)', () => {
	let gameState: GameState;

	beforeEach(() => {
		gameState = {
			board: createEmptyBoard(),
			turn: Color.WHITE,
			castling: { wK: true, wQ: true, bK: true, bQ: true },
			enPassantTarget: null,
			halfMoveClock: 0,
			fullMoveClock: 1,
		};
	});

	describe('La Promotion du Pion', () => {
		it('Devrait exiger la propriété "promotion" quand un pion blanc atteint la ligne 0', () => {
			gameState.board[1][0] = { type: PieceType.PAWN, color: Color.WHITE }; // Pion blanc en A7 (Ligne 1)
			
			const moveWithoutPromo: MoveAction = { from: { row: 1, col: 0 }, to: { row: 0, col: 0 } };
			const moveWithPromo: MoveAction = { from: { row: 1, col: 0 }, to: { row: 0, col: 0 }, promotion: PieceType.QUEEN };

			expect(isValidMove(gameState, moveWithoutPromo)).toBe(false); // Refusé car pas de propriété promotion
			expect(isValidMove(gameState, moveWithPromo)).toBe(true);     // Accepté !
		});

		it('Devrait refuser une promotion si la pièce n\'est pas un pion', () => {
			gameState.board[1][0] = { type: PieceType.ROOK, color: Color.WHITE }; // Tour en A7
			
			// Une Tour n'a pas le droit d'avoir la propriété "promotion"
			const illegalPromoMove: MoveAction = { from: { row: 1, col: 0 }, to: { row: 0, col: 0 }, promotion: PieceType.QUEEN };
			
			expect(isValidMove(gameState, illegalPromoMove)).toBe(false);
		});
	describe('La Prise en Passant', () => {
		it('Devrait accepter la prise en passant si la cible est valide', () => {
			// Pion blanc en D5 (Ligne 3, Col 3)
			gameState.board[3][3] = { type: PieceType.PAWN, color: Color.WHITE };
			// Pion noir en E5 (Ligne 3, Col 4) qui vient de faire un double pas depuis E7
			gameState.board[3][4] = { type: PieceType.PAWN, color: Color.BLACK };
			
			// Le jeu nous signale que la case survolée (E6 -> Ligne 2, Col 4) est prenable
			gameState.enPassantTarget = { row: 2, col: 4 };

			// Le pion blanc attaque la case E6 (qui est pourtant vide)
			const enPassantMove: MoveAction = { from: { row: 3, col: 3 }, to: { row: 2, col: 4 } };
			expect(isValidMove(gameState, enPassantMove)).toBe(true);
		});

		it('Devrait refuser le mouvement en diagonale sur case vide si ce n\'est pas la cible En Passant', () => {
			gameState.board[3][3] = { type: PieceType.PAWN, color: Color.WHITE };
			
			// Pas de cible en passant définie
			gameState.enPassantTarget = null;

			const invalidMove: MoveAction = { from: { row: 3, col: 3 }, to: { row: 2, col: 4 } };
			expect(isValidMove(gameState, invalidMove)).toBe(false);
		});

		it('Devrait interdire une prise en passant qui met son propre Roi en échec (Simulation Phase 3)', () => {
			// Roi blanc en A5 (Ligne 3, Col 0)
			gameState.board[3][0] = { type: PieceType.KING, color: Color.WHITE };
			// Pion blanc en D5 (Ligne 3, Col 3)
			gameState.board[3][3] = { type: PieceType.PAWN, color: Color.WHITE };
			// Pion noir en E5 (Ligne 3, Col 4) - Cible de la prise
			gameState.board[3][4] = { type: PieceType.PAWN, color: Color.BLACK };
			// Tour noire en H5 (Ligne 3, Col 7)
			gameState.board[3][7] = { type: PieceType.ROOK, color: Color.BLACK };
			
			gameState.enPassantTarget = { row: 2, col: 4 };

			// Si le pion blanc fait sa prise en passant, il libère la ligne 3 pour la Tour noire qui attaquera le Roi blanc !
			const suicidalEnPassant: MoveAction = { from: { row: 3, col: 3 }, to: { row: 2, col: 4 } };
			
			// Le coup doit être bloqué par l'arbitre
			expect(isValidMove(gameState, suicidalEnPassant)).toBe(false);
		});
		});
		describe('Le Roque (Castling)', () => {
		beforeEach(() => {
			// On place le Roi blanc en E1 et ses deux Tours en A1 et H1
			gameState.board[7][4] = { type: PieceType.KING, color: Color.WHITE }; // E1
			gameState.board[7][0] = { type: PieceType.ROOK, color: Color.WHITE }; // A1 (Reine)
			gameState.board[7][7] = { type: PieceType.ROOK, color: Color.WHITE }; // H1 (Roi)
		});

		it('Devrait accepter un petit roque (côté Roi) valide', () => {
			const kingsideCastling: MoveAction = { from: { row: 7, col: 4 }, to: { row: 7, col: 6 } }; // E1 vers G1
			expect(isValidMove(gameState, kingsideCastling)).toBe(true);
		});

		it('Devrait accepter un grand roque (côté Reine) valide', () => {
			const queensideCastling: MoveAction = { from: { row: 7, col: 4 }, to: { row: 7, col: 2 } }; // E1 vers C1
			expect(isValidMove(gameState, queensideCastling)).toBe(true);
		});

		it('Devrait refuser le roque si les droits (gameState.castling) sont à false', () => {
			// On retire le droit de roquer côté Roi pour les Blancs (wK)
			gameState.castling.wK = false;
			const kingsideCastling: MoveAction = { from: { row: 7, col: 4 }, to: { row: 7, col: 6 } };
			expect(isValidMove(gameState, kingsideCastling)).toBe(false);
		});

		it('Devrait refuser le roque s\'il y a une pièce entre le Roi et la Tour', () => {
			// On place un Fou entre le Roi et la Tour H1
			gameState.board[7][5] = { type: PieceType.BISHOP, color: Color.WHITE }; // F1
			const kingsideCastling: MoveAction = { from: { row: 7, col: 4 }, to: { row: 7, col: 6 } };
			expect(isValidMove(gameState, kingsideCastling)).toBe(false);
		});

		it('Devrait refuser le roque si le Roi est actuellement en échec', () => {
			// Tour noire en E8 qui fait échec au Roi blanc en E1
			gameState.board[0][4] = { type: PieceType.ROOK, color: Color.BLACK }; 
			const kingsideCastling: MoveAction = { from: { row: 7, col: 4 }, to: { row: 7, col: 6 } };
			expect(isValidMove(gameState, kingsideCastling)).toBe(false);
		});

		it('Devrait refuser le roque si le Roi traverse une case attaquée', () => {
			// Tour noire en F8 qui attaque la case F1 (case que le Roi doit traverser pour aller en G1)
			gameState.board[0][5] = { type: PieceType.ROOK, color: Color.BLACK }; 
			const kingsideCastling: MoveAction = { from: { row: 7, col: 4 }, to: { row: 7, col: 6 } };
			expect(isValidMove(gameState, kingsideCastling)).toBe(false);
		});
	});
	});
	describe('Traduction textuelle (UCI et FEN)', () => {
	
	describe('moveToUCI (Génération des coordonnées)', () => {
		it('Devrait traduire un mouvement classique (Pion E2 vers E4)', () => {
			const move: MoveAction = { from: { row: 6, col: 4 }, to: { row: 4, col: 4 } };
			expect(moveToUCI(move)).toBe('e2e4');
		});

		it('Devrait traduire un mouvement de Cavalier (B1 vers C3)', () => {
			const move: MoveAction = { from: { row: 7, col: 1 }, to: { row: 5, col: 2 } };
			expect(moveToUCI(move)).toBe('b1c3');
		});

		it('Devrait inclure la lettre de promotion si présente (ex: a7 vers a8 en Reine)', () => {
			const move: MoveAction = { from: { row: 1, col: 0 }, to: { row: 0, col: 0 }, promotion: PieceType.QUEEN };
			expect(moveToUCI(move)).toBe('a7a8q');
		});
	});

	describe('gameStateToFen (Génération de l\'état du plateau)', () => {
		it('Devrait générer la chaîne FEN parfaite pour le plateau de départ', () => {
			const initialState: GameState = {
				board: createInitialBoard(),
				turn: Color.WHITE,
				castling: { wK: true, wQ: true, bK: true, bQ: true },
				enPassantTarget: null,
				halfMoveClock: 0,
				fullMoveClock: 1
			};
			const expectedFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
			expect(gameSateToFen(initialState)).toBe(expectedFen);
		});

		it('Devrait gérer correctement un plateau sans droits de roque et avec une cible En Passant', () => {
			const state: GameState = {
				board: createInitialBoard(),
				turn: Color.BLACK,
				castling: { wK: false, wQ: false, bK: false, bQ: false },
				enPassantTarget: { row: 5, col: 4 }, // Case E3
				halfMoveClock: 3,
				fullMoveClock: 15
			};
			// On s'attend à "b" pour le tour des noirs, "-" pour les roques, "e3" pour l'en passant
			const expectedFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b - e3 3 15';
			expect(gameSateToFen(state)).toBe(expectedFen);
		});
	});
	describe('Moteur d\'exécution (executeMove)', () => {
	let gameState: GameState;

	beforeEach(() => {
		gameState = {
			board: createEmptyBoard(),
			turn: Color.WHITE,
			castling: { wK: true, wQ: true, bK: true, bQ: true },
			enPassantTarget: null,
			halfMoveClock: 0,
			fullMoveClock: 1,
		};
	});

	describe('Déplacement standard et Horloges', () => {
		it('Devrait déplacer la pièce et vider la case de départ', () => {
			gameState.board[7][1] = { type: PieceType.KNIGHT, color: Color.WHITE }; // Cavalier en B1
			const move: MoveAction = { from: { row: 7, col: 1 }, to: { row: 5, col: 2 } }; // Va en C3
			
			const newState = executeMove(gameState, move);
			
			expect(newState.board[7][1]).toBeNull(); // Départ vide
			expect(newState.board[5][2]).toEqual({ type: PieceType.KNIGHT, color: Color.WHITE }); // Arrivée occupée
		});

		it('Devrait changer le tour de jeu', () => {
			gameState.board[7][1] = { type: PieceType.KNIGHT, color: Color.WHITE };
			const move: MoveAction = { from: { row: 7, col: 1 }, to: { row: 5, col: 2 } };
			
			const newState = executeMove(gameState, move);
			expect(newState.turn).toBe(Color.BLACK); // Au tour des Noirs
		});

		it('Devrait incrémenter le compteur de tours complets (fullMoveClock) uniquement après le tour des Noirs', () => {
			gameState.board[0][1] = { type: PieceType.KNIGHT, color: Color.BLACK };
			gameState.turn = Color.BLACK; // On simule que c'est aux Noirs de jouer
			
			const move: MoveAction = { from: { row: 0, col: 1 }, to: { row: 2, col: 2 } };
			const newState = executeMove(gameState, move);
			
			expect(newState.turn).toBe(Color.WHITE);
			expect(newState.fullMoveClock).toBe(2); // Le tour complet est terminé, on passe au tour 2
		});

		it('Devrait réinitialiser l\'horloge des 50 coups (halfMoveClock) si un pion bouge', () => {
			gameState.halfMoveClock = 15; // L'horloge tournait depuis 15 coups
			gameState.board[6][4] = { type: PieceType.PAWN, color: Color.WHITE };
			const move: MoveAction = { from: { row: 6, col: 4 }, to: { row: 5, col: 4 } };
			
			const newState = executeMove(gameState, move);
			expect(newState.halfMoveClock).toBe(0); // Remise à zéro !
		});

		it('Devrait réinitialiser l\'horloge des 50 coups en cas de capture', () => {
			gameState.halfMoveClock = 20;
			gameState.board[4][4] = { type: PieceType.ROOK, color: Color.WHITE };
			gameState.board[4][5] = { type: PieceType.BISHOP, color: Color.BLACK }; // Pièce à capturer
			const captureMove: MoveAction = { from: { row: 4, col: 4 }, to: { row: 4, col: 5 } };
			
			const newState = executeMove(gameState, captureMove);
			expect(newState.halfMoveClock).toBe(0); // Remise à zéro !
		});
	});

	describe('Règles Spéciales', () => {
		it('Devrait ouvrir la fenêtre d\'En Passant sur un double pas de pion', () => {
			gameState.board[6][4] = { type: PieceType.PAWN, color: Color.WHITE }; // Pion en E2
			const doubleStep: MoveAction = { from: { row: 6, col: 4 }, to: { row: 4, col: 4 } }; // Va en E4
			
			const newState = executeMove(gameState, doubleStep);
			expect(newState.enPassantTarget).toEqual({ row: 5, col: 4 }); // La case E3 est ciblable
		});

		it('Devrait supprimer le pion adverse lors d\'une Prise en Passant', () => {
			gameState.board[3][3] = { type: PieceType.PAWN, color: Color.WHITE }; // D5
			gameState.board[3][4] = { type: PieceType.PAWN, color: Color.BLACK }; // E5 (Cible)
			gameState.enPassantTarget = { row: 2, col: 4 }; // E6
			
			const enPassantMove: MoveAction = { from: { row: 3, col: 3 }, to: { row: 2, col: 4 } };
			const newState = executeMove(gameState, enPassantMove);
			
			// Le pion blanc est bien arrivé en E6
			expect(newState.board[2][4]).toEqual({ type: PieceType.PAWN, color: Color.WHITE });
			// Le pion noir en E5 a bien été supprimé du plateau (magie !)
			expect(newState.board[3][4]).toBeNull(); 
		});

		it('Devrait transformer le pion lors d\'une Promotion', () => {
			gameState.board[1][0] = { type: PieceType.PAWN, color: Color.WHITE }; // A7
			const promoMove: MoveAction = { from: { row: 1, col: 0 }, to: { row: 0, col: 0 }, promotion: PieceType.QUEEN };
			
			const newState = executeMove(gameState, promoMove);
			
			// Le pion est devenu une Reine
			expect(newState.board[0][0]).toEqual({ type: PieceType.QUEEN, color: Color.WHITE });
		});

		it('Devrait téléporter la Tour lors d\'un Petit Roque et révoquer les droits', () => {
			gameState.board[7][4] = { type: PieceType.KING, color: Color.WHITE }; // E1
			gameState.board[7][7] = { type: PieceType.ROOK, color: Color.WHITE }; // H1
			
			const kingsideCastling: MoveAction = { from: { row: 7, col: 4 }, to: { row: 7, col: 6 } }; // G1
			const newState = executeMove(gameState, kingsideCastling);
			
			// Le Roi est en G1
			expect(newState.board[7][6]).toEqual({ type: PieceType.KING, color: Color.WHITE });
			// La Tour est passée en F1
			expect(newState.board[7][5]).toEqual({ type: PieceType.ROOK, color: Color.WHITE });
			// L'ancienne case de la Tour est vide
			expect(newState.board[7][7]).toBeNull();
			// Les droits de roque blancs sont perdus
			expect(newState.castling.wK).toBe(false);
			expect(newState.castling.wQ).toBe(false);
		});
	});

	describe('Perte des droits de Roque', () => {
		it('Devrait faire perdre le droit de roquer côté Reine si la Tour A1 bouge', () => {
			gameState.board[7][0] = { type: PieceType.ROOK, color: Color.WHITE }; // Tour A1
			const moveRook: MoveAction = { from: { row: 7, col: 0 }, to: { row: 7, col: 1 } };
			
			const newState = executeMove(gameState, moveRook);
			expect(newState.castling.wQ).toBe(false); // Perdu
			expect(newState.castling.wK).toBe(true);  // Toujours valide
		});

		it('Devrait faire perdre le droit de roquer si la Tour adverse est capturée sur sa case de départ', () => {
			// Les Noirs ont encore leurs droits
			expect(gameState.castling.bK).toBe(true);
			
			gameState.board[7][4] = { type: PieceType.ROOK, color: Color.WHITE };
			gameState.board[0][7] = { type: PieceType.ROOK, color: Color.BLACK }; // Tour noire H8
			
			// La Tour blanche traverse le plateau et mange la Tour H8
			const captureRook: MoveAction = { from: { row: 7, col: 4 }, to: { row: 0, col: 7 } };
			const newState = executeMove(gameState, captureRook);
			
			// Les Noirs ont perdu leur droit de roque côté Roi à cause de la capture
			expect(newState.castling.bK).toBe(false);
		});
	});
	describe('Evaluation de la fin de partie (evaluateGameStatus)', () => {
	let gameState: GameState;

	beforeEach(() => {
		gameState = {
			board: createEmptyBoard(),
			turn: Color.WHITE, // Par défaut, on évalue la situation pour le joueur Blanc
			castling: { wK: false, wQ: false, bK: false, bQ: false },
			enPassantTarget: null,
			halfMoveClock: 0,
			fullMoveClock: 10
		};
	});

	it('Devrait renvoyer "check" si le Roi est attaqué MAIS peut fuir', () => {
		gameState.board[7][4] = { type: PieceType.KING, color: Color.WHITE }; // Roi blanc en E1
		gameState.board[0][4] = { type: PieceType.ROOK, color: Color.BLACK }; // Tour noire en E8 (qui attaque E1)
		
		// Le Roi blanc est attaqué par la Tour sur la colonne E, mais il peut fuir en D1 ou F1
		expect(evaluateGameStatus(gameState)).toBe('check');
	});

	it('Devrait renvoyer "check" si le Roi est attaqué MAIS une pièce peut le défendre', () => {
		gameState.board[7][4] = { type: PieceType.KING, color: Color.WHITE }; // Roi blanc en E1
		gameState.board[0][4] = { type: PieceType.ROOK, color: Color.BLACK }; // Tour noire en E8
		gameState.board[7][0] = { type: PieceType.ROOK, color: Color.WHITE }; // Tour blanche en A1
		
		// Le Roi blanc ne peut pas avancer (la ligne 7 est la limite), mais la Tour blanche peut venir en E1 pour bloquer l'échec !
		expect(evaluateGameStatus(gameState)).toBe('check');
	});

	it('Devrait renvoyer "mate" (Échec et Mat - Mat du couloir)', () => {
		gameState.board[7][4] = { type: PieceType.KING, color: Color.WHITE }; // Roi en E1
		
		// Les propres pions du Roi l'empêchent d'avancer
		gameState.board[6][3] = { type: PieceType.PAWN, color: Color.WHITE }; // D2
		gameState.board[6][4] = { type: PieceType.PAWN, color: Color.WHITE }; // E2
		gameState.board[6][5] = { type: PieceType.PAWN, color: Color.WHITE }; // F2
		
		// Une Tour ennemie l'attaque sur la dernière ligne (ligne 7 de la matrice = ligne 1 de l'échiquier)
		gameState.board[7][0] = { type: PieceType.ROOK, color: Color.BLACK }; // Tour en A1
		
		// Le Roi est attaqué, ne peut pas fuir, et aucune pièce ne peut s'interposer -> MAT
		expect(evaluateGameStatus(gameState)).toBe('mate');
	});

	it('Devrait renvoyer "mate" (Échec et Mat - Baiser de la mort)', () => {
		gameState.board[7][4] = { type: PieceType.KING, color: Color.WHITE }; // Roi blanc en E1
		gameState.board[6][4] = { type: PieceType.QUEEN, color: Color.BLACK }; // Reine noire collée devant en E2
		gameState.board[5][4] = { type: PieceType.KING, color: Color.BLACK }; // Roi noir en E3 qui protège sa Reine
		
		expect(evaluateGameStatus(gameState)).toBe('mate');
	});

	it('Devrait renvoyer "stalemate" (Match Nul / Pat)', () => {
		// On configure une situation classique de Pat pour les Noirs (c'est au tour des Noirs de jouer)
		gameState.turn = Color.BLACK; 
		
		gameState.board[0][0] = { type: PieceType.KING, color: Color.BLACK }; // Roi noir isolé dans le coin en A8
		gameState.board[2][1] = { type: PieceType.QUEEN, color: Color.WHITE }; // Reine blanche en B6
		gameState.board[7][7] = { type: PieceType.KING, color: Color.WHITE }; // Roi blanc loin en H1
		
		// La Reine blanche contrôle la colonne B, la ligne 6, et la diagonale qui coupe le Roi noir.
		// Le Roi noir en A8 N'EST PAS attaqué sur sa case actuelle (donc pas d'échec), 
		// mais toutes les cases libres autour de lui sont menacées par la Reine blanche.
		// Il n'a absolument aucun mouvement légal possible -> PAT
		expect(evaluateGameStatus(gameState)).toBe('stalemate');
	});
	describe('Le Chef d\'Orchestre (processMove)', () => {
	let initialGameState: GameState;

	beforeEach(() => {
		// On part sur un plateau de départ complet pour la majorité des tests
		initialGameState = {
			board: createInitialBoard(),
			turn: Color.WHITE,
			castling: { wK: true, wQ: true, bK: true, bQ: true },
			enPassantTarget: null,
			halfMoveClock: 0,
			fullMoveClock: 1
		};
	});

	it('Devrait refuser un coup illégal et renvoyer le statut "invalid" avec le FEN inchangé', () => {
		const initialFen = gameSateToFen(initialGameState);
		
		// Un pion blanc en E2 (ligne 6) essaye de reculer en E1 (ligne 7), ce qui est illégal
		const illegalMove: MoveAction = { from: { row: 6, col: 4 }, to: { row: 7, col: 4 } };
		
		const response = processMove(initialGameState, illegalMove);
		
		expect(response.status).toBe('invalid');
		expect(response.uci).toBe('e2e1');
		expect(response.fen).toBe(initialFen); // Le FEN ne doit pas avoir changé
	});

	it('Devrait accepter un coup valide et renvoyer le nouveau FEN avec le statut "valid"', () => {
		// Le pion blanc avance de E2 (ligne 6) à E4 (ligne 4)
		const validMove: MoveAction = { from: { row: 6, col: 4 }, to: { row: 4, col: 4 } };
		
		const response = processMove(initialGameState, validMove);
		
		expect(response.status).toBe('valid');
		expect(response.uci).toBe('e2e4');
		// On vérifie quelques éléments clés du nouveau FEN :
		// - C'est au tour des noirs ("b")
		// - La cible en passant est e3 ("e3")
		expect(response.fen).toContain(' b KQkq e3 0 1'); 
	});

	it('Devrait détecter un mouvement mettant le Roi adverse en échec ("check")', () => {
		// On vide le plateau pour créer un scénario sur mesure
		const customState: GameState = {
			board: Array.from({ length: 8 }, () => new Array(8).fill(null)),
			turn: Color.WHITE,
			castling: { wK: false, wQ: false, bK: false, bQ: false },
			enPassantTarget: null,
			halfMoveClock: 0,
			fullMoveClock: 5
		};
		
		customState.board[0][4] = { type: PieceType.KING, color: Color.BLACK }; // Roi noir en E8
		customState.board[7][4] = { type: PieceType.KING, color: Color.WHITE }; // Roi blanc en E1
		customState.board[7][0] = { type: PieceType.ROOK, color: Color.WHITE }; // Tour blanche en A1
		
		// La Tour blanche va de A1 (7,0) à A8 (0,0) pour faire échec au Roi noir en E8
		const checkMove: MoveAction = { from: { row: 7, col: 0 }, to: { row: 0, col: 0 } };
		
		const response = processMove(customState, checkMove);
		
		expect(response.status).toBe('check');
		expect(response.uci).toBe('a1a8');
	});

	it('Devrait détecter un mouvement provoquant un Échec et Mat ("mate")', () => {
		// Scénario de mat du couloir
		const customState: GameState = {
			board: Array.from({ length: 8 }, () => new Array(8).fill(null)),
			turn: Color.WHITE,
			castling: { wK: false, wQ: false, bK: false, bQ: false },
			enPassantTarget: null,
			halfMoveClock: 0,
			fullMoveClock: 10
		};
		
		customState.board[0][0] = { type: PieceType.KING, color: Color.BLACK }; // Roi noir coincé en A8
		customState.board[1][0] = { type: PieceType.PAWN, color: Color.BLACK }; // Pion noir A7
		customState.board[1][1] = { type: PieceType.PAWN, color: Color.BLACK }; // Pion noir B7
		customState.board[7][7] = { type: PieceType.ROOK, color: Color.WHITE }; // Tour blanche loin en H1
		
		// La Tour blanche traverse tout le plateau de H1 (7,7) à H8 (0,7) pour mater le Roi noir
		const mateMove: MoveAction = { from: { row: 7, col: 7 }, to: { row: 0, col: 7 } };
		
		const response = processMove(customState, mateMove);
		
		expect(response.status).toBe('mate');
		expect(response.uci).toBe('h1h8');
	});
});
});
});
	describe('Règles de Nulle (Draw Rules) - evaluateGameStatus', () => {

  describe('Règle des 50 coups', () => {
    it('devrait retourner "draw" si le compteur de demi-coups atteint 100', () => {
      // Le '100' à la fin indique 50 coups complets sans capture ni mouvement de pion
      const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 100 51';
      const gameState = FENToGameState(fen);
      
      const status = evaluateGameStatus(gameState);
      
      expect(status).toBe('draw');
    });

    it('devrait retourner "valid" si le compteur est à 99', () => {
      // Juste avant la limite
      const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 99 50';
      const gameState = FENToGameState(fen);
      
      const status = evaluateGameStatus(gameState);
      
      expect(status).not.toBe('draw');
    });
  });
  describe('Manque de matériel (Insufficient Material)', () => {
    it('devrait retourner "draw" pour Roi contre Roi', () => {
      // Un plateau vide avec juste un roi blanc en h1 et un roi noir en a1
      const fen = '8/8/8/8/8/8/8/k6K w - - 0 1';
      const gameState = FENToGameState(fen);
      
      const status = evaluateGameStatus(gameState);
      
      expect(status).toBe('draw');
    });

    it('devrait retourner "draw" pour Roi + Fou contre Roi', () => {
      // Roi noir en a1, Roi blanc en h1, Fou blanc en g1
      const fen = '8/8/8/8/8/8/8/k5BK w - - 0 1';
      const gameState = FENToGameState(fen);
      
      const status = evaluateGameStatus(gameState);
      
      expect(status).toBe('draw');
    });

    it('devrait retourner "draw" pour Roi + Cavalier contre Roi', () => {
      // Roi noir en a1, Roi blanc en h1, Cavalier blanc en g1
      const fen = '8/8/8/8/8/8/8/k5NK w - - 0 1';
      const gameState = FENToGameState(fen);
      
      const status = evaluateGameStatus(gameState);
      
      expect(status).toBe('draw');
    });

    it('devrait retourner "valid" s\'il y a un Pion sur le plateau (mat possible par promotion)', () => {
      // Roi noir en a1, Roi blanc en h1, Pion blanc en g1
      const fen = '8/8/8/8/8/8/8/k5PK w - - 0 1';
      const gameState = FENToGameState(fen);
      
      const status = evaluateGameStatus(gameState);
      
      expect(status).toBe('valid'); // ou 'check'/'mate' selon la position, mais pas 'draw'
    });
  });
  describe('Triple Répétition - processMove', () => {
  it('devrait retourner "draw" si la position cible a déjà été vue 2 fois dans l\'historique', () => {
    // État actuel : Cavalier blanc en c1
    const currentFen = '8/8/8/8/8/8/8/k1N4K w - - 0 10';
    const gameState = FENToGameState(currentFen);
    
    // Le coup : le Cavalier bouge de c1 vers a2
    const moveAction = UCIToMove('c1a2');

    // La position cible (Cavalier en a2) a déjà été atteinte aux coups 4 et 8
    // On simule un historique où cette position exacte existe déjà 2 fois
    const fakeHistory = [
      '8/8/8/8/8/8/N7/k6K b - - 0 4',  // Première fois
      '8/8/8/8/8/8/8/k1N4K w - - 1 5',  // Une autre position
      '8/8/8/8/8/8/N7/k6K b - - 0 8',  // Deuxième fois
      currentFen                       // Coup actuel (10)
    ];

    // On processe le mouvement avec l'historique
    const response = processMove(gameState, moveAction, fakeHistory);

    // Le coup amène la position pour la 3ème fois, donc match nul
    expect(response.status).toBe('draw');
  });

  it('devrait retourner "valid" si la position cible n\'a été vue qu\'une seule fois', () => {
  // On ajoute des pions (p/P) pour que le matériel soit suffisant
  const currentFen = '8/8/8/8/4p3/4P3/8/k1N4K w - - 0 10';
  const gameState = FENToGameState(currentFen);
  const moveAction = UCIToMove('c1a2');

  // La position après c1a2 n'a été vue qu'une seule fois dans l'historique
  const fakeHistory = [
    '8/8/8/8/4p3/4P3/N7/k6K b - - 0 4', // Vu 1 seule fois
    currentFen
  ];

  const response = processMove(gameState, moveAction, fakeHistory);

  expect(response.status).toBe('valid');
});
});
});
});
});
});
});
