# Placeholder — Intégration front / back / db (register, login, jeu)

> Note de suivi de l'implémentation **minimale et provisoire** branchant le front sur
> l'auth backend existante. Objectif : parcours register → login → page de jeu, en
> appelant réellement le backend NestJS + la DB Postgres.
>
> Date : 2026-06-21 — branche `dev`.

## Parcours utilisateur

1. Au démarrage : **page de connexion** (`login`).
2. Lien « S'inscrire » → page **register** (username / email / mot de passe ≥ 8 car.).
   Au succès → retour sur login.
3. Connexion → bascule sur la **page de jeu** (échecs vs bot).
4. Bouton « Jouer sans compte » → accès direct au jeu (le jeu **n'est pas protégé** par l'auth).

## Ce qui a été ajouté

| Élément | Fichier | Rôle |
|---|---|---|
| Proxy Vite | `frontend/vite.config.ts` | route `/auth` → `http://backend:3000` (même origine) |
| Helper API | `frontend/src/api/auth.ts` | `register()` / `login()` via `fetch`, gestion d'erreur |
| Page inscription | `frontend/src/pages/RegisterPage.tsx` | formulaire → `POST /auth/register` |
| Page connexion | `frontend/src/pages/LoginPage.tsx` | formulaire → `POST /auth/login` |
| Page jeu | `frontend/src/pages/GamePage.tsx` | scène Babylon + worker (logique déplacée depuis `App.tsx`) |
| Routeur | `frontend/src/App.tsx` | bascule de vue `useState<'login'\|'register'\|'game'>` |

**Backend : aucune modification.** Les endpoints `auth/register` et `auth/login`
existaient déjà et sont réutilisés tels quels.

## Ce qui est PROVISOIRE / placeholder (à reprendre)

- **Proxy Vite = dev uniquement.** Le serveur de dev Vite n'existe pas en prod (le front
  y est buildé en statique). → À remplacer par un **reverse proxy nginx** devant le front
  qui route `/auth` vers le backend (même origine, pas de CORS, cookies simples).
- **Routing `useState`** : pas d'URL réelle, le bouton retour du navigateur et le refresh
  ramènent à l'écran de login. → Migrer vers `react-router-dom` si ce front devient la base.
- **Token en `localStorage`** : on stocke `accessToken` + `username` au login, mais il n'y a
  **pas de refresh automatique** ni de **logout câblé**, et le token n'est pas (encore)
  envoyé en `Authorization: Bearer` sur des routes protégées.
- **Jeu non protégé par l'auth** (choix assumé : les échecs tournent 100 % côté client/WASM).
- **Styles inline minimalistes**, pas de framework CSS.
- **Validation front légère** (champs requis, `minLength` mot de passe) ; la vraie validation
  reste côté backend (DTO `class-validator`).

## Tester en local

1. `make dev` (build + up + migrations Prisma).
2. Ouvrir `http://localhost:5173` → page de connexion.
3. S'inscrire ; vérifier `POST /auth/register` (onglet Network) puis le compte en DB via
   `make check-db` (Prisma Studio) ou `make db-shell`.
4. Se connecter ; vérifier `POST /auth/login` (200, `accessToken` en réponse, cookie
   `refreshToken` posé) → bascule sur le jeu.
5. Jouer un coup contre le bot.
6. Mauvais mot de passe → message d'erreur affiché dans le formulaire.
