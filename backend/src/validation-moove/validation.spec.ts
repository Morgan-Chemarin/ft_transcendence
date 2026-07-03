import { isMoveCoherent, isPseudoLegalMove, isValidMove } from './validation';
import { createInitialBoard, moveToUCI, gameSateToFen, } from './utils';
import { GameState, MoveAction, Color, PieceType, Board  } from './types';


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
});
});
});
});
