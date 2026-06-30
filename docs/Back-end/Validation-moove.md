# Move validator

## Vue d'ensemble

Le Move Validator agit comme l'arbitre et le cerveau central de notre architecture multijoueur. Reposant sur le principe fondamental de sécurité "Never trust the client". Ce module a pour role d'empecher la triche ou la désynchronisation.Lorsqu'un joueur tente une action via l'interface 3D, ce moteur intercepte la demande, recalcule la physique du plateau coté serveur, et vérifie la légalité du coup avant de l'autoriser et de le diffuser a l'adversaire.

## Architecture

### Tableau :
- Utilisation d'un tableau 1D (64 cases) :
	- Avantage : Un mouvement devient une simple addition ou soustraction. Par exemple, avancer d'une case vers le nord équivaut a `index - 8`.

```typescript
type Board = (Piece | null)[]; // Le tableau contiendra soit des pièces soit du vide

const live_board: Board = Array(64).fill(null); // Creation d'un tableau de 64 emplacement remplis de caracteres null
```

### Les pieces :
- Chaque case occupée contient un objet Piece.

```typescript
export enum Color
{
	WHITE = 'w',
	BLACK = 'b'
}

export enum PieceType
{
	PAWN = 'p', KNIGHT = 'n', BISHOP = 'b',
	ROOK = 'r', QUEEN = 'q', KING = 'k'
}

export interface Piece
{
	type: PieceType;
	color: Color;
}
```

### Game State :
- L'état d'une partie sera gérer par une interface, L'état global du jeu est la représentation exacte sous forme d'objet de la notation FEN

```typescript
export interface GameState
{
	board: Board; // L'état actuel des 64 cases
	turn: Color; // À qui le tour de jouer ?
	castling: // roque restants
	{
		wK: boolean, wQ: boolean, // Blanc : Petit roque (King), Grand roque (Queen)
		bK: boolean, bQ: boolean  // Noir : Petit roque (King), Grand roque (Queen)
	};
	enPassantTarget: number | null; // L'index (0-63) de la case cible de la prise en passant, sinon null
	halfMoveClock: number;          // Compteur pour la règle des 50 coups
	fullMoveNumber: number;         // Numéro du tour actuel
}
```

### La requete de mouvement :
- Le paquet de données que le validateur recoit de la part du Gateway WebSocket sera lui aussi une interface

```typescript
export interface MoveAction
{
	from: number; // Index de départ
	to: number; // Index d'arrivée
	promotion?: PieceType;    // Uniquement si un pion atteint la dernière ligne
}
```

## Déroulé d'une validation de mouvement

- Etape 1 : Est ce que le mouvement est cohérent
	- Est ce que c'est bien au tour du joueur de cette couleur de jouer ?
	- La case de départ `move.from` contient-elle bien une piece ?
	- La couleur de cette piece correspond-elle au joueur actuel ?
	- La case d'arrivée `move.to` contient-elle une piece de la meme couleur ?

- Etape 2 : Le moteur vérifie si la piece a physiquement le droit d'aller sur la case d'arrivée
	- Le moteur calcule la différence entre l'index d'arrivée et l'index de départ.
	- Pour les pieces glissantes (Fou, Tour, Reine), le moteur inspecte chaque case traversée sur le plateau. Si une case n'est pas vide, la trajectoire est bloquée.
	- Le Cavalier valide uniquement sa case d'arrivée, car il a le droit de sauter par dessus les autres pieces.

- Etape 3 : Simulation d'échec
	- Il faut regarder si quand on déplace une piece, on ne met pas son roi en situation d'échec ou bien qu'il soit déja en échec.

- Etape 4 : Si le coup passe l'étape 3, il est accepté. Le moteur met à jour le `GameState`
	- Déplacement de la piece sur le tableau principal et suppression de la pièce capturée.
	- Mise a jour des droits de Roque et de la case cible d'En Passant.
	- Incrémentation des compteurs.
	- Inversion du tour.

#### Sources :
https://fr.wikipedia.org/wiki/R%C3%A8gles_du_jeu_d%27%C3%A9checs

https://www.typescripttutorial.net/