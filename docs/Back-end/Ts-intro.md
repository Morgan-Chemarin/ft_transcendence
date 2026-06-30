# Qu'est ce que TypeScript ?

TypeScript est un langage de programmation développé par Microsoft. Il s'agit d'une surcouche de JavaScript. Il permet d'ajouter des types aux variables et fonctions. Cela aide a détecter les erreurs avant d'exécuter le code

# Points forts et points faibles

#### - Points forts :

- typage statique, contrairement au JavaScript, en TypeScript on declare explicitement le type des variables, des parametres et du retour des fonctions.

- Les browser ne comprennent pas le TypeScript. Le code passe par une etape de compilation qui verifie qu'il y a aucune erreur, puis le traduit en JavaScript.

- les modificateurs d’accès et l’interface de TypeScript peuvent être un avantage supplémentaire dans la communication des API.


#### - Points faibles :

- Plus compliquer a prendre en mains par rapport a JavaScript.

- Nécessite une étape de compilation supplémentaire.


# Syntaxe de base

#### - Les types :

```typescript
let var1: number = 42;
let var2: string = "forty two"
let var3: boolean = true;
```

On peut aussi ecrire ```let var1 = 42;```.

L'utilisation de any doit être strictement évitée, car elle annule tous les avantages de sécurité du TypeScript

#### - Les interfaces :

Les interfaces en TypeScript sont un moyen puissant de définir des contrats au sein du code ainsi que de définir des formes personnalisées pour des types de données complexes. Elles permettent de définir la structure spécifique qu'un objet doit suivre.

```typescript
interface Player {
	username: string;
	elo: number;
	isOnline: boolean;
}

const user1: Player = {
	username: "qwerty123",
	elo: 1677,
	isOnline: true
};
```

#### - Les Union Types :

C'est la possibilité pour une variable d'accepter plusieurs types de données différents selon le contexte (par exemple, une variable de score qui peut être un number pendant la partie, ou une string comme "Match Nul" à la fin)

```typescript
let result: number | string;
result = 42;
result = "aaaa";
```

#### - Les Enums :

C'est une liste fermée de choix définis et nommés, parfaite pour représenter des catégorie fixes.

```typescript
enum PieceType {
  COLOR = 'red',
  NAME = 'test',
  TYPE = 'square'
}
```

#### - Les classes et modificateurs :

Contrairement au JavaScript, TypeScript permet de protéger les données d'une classe.

```typescript
class CompteBancaire
{
	private solde: number = 100; // Sécurisé : personne ne peut modifier le solde directement

	public deposerArgent(montant: number): void
	{
		this.solde += montant;
	}
}

const monCompte = new CompteBancaire();
monCompte.deposerArgent(50); // OK (Méthode publique)

// ERREUR : monCompte.solde = 999999; -> TS bloque, triche impossible !
```

#### Sources :
https://www.bureaudestalents.com/glossaire-tech/typescript
https://www.codeur.com/blog/differences-typescript-vs-javascript/
https://www.axopen.com/technos/versus/typescript-vs-javascript/
https://angular.fr/typescript/interface