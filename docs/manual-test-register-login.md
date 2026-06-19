# Plan — Test manuel register → login → échiquier

**Objectif :** vérifier la chaîne complète front → back → DB → back → front sur l'état actuel
du projet : un user s'inscrit, se connecte, et arrive sur la page de l'échiquier.

**Portée :** UI minimale, sans style, juste fonctionnelle. Pas de routing/garde réelle —
un simple switch d'état React pilote l'enchaînement register → login → échiquier.
L'UI propre du flow d'auth reste le module "Standard User Management" de jmagand ;
ce qui est construit ici ne fait pas doublon, juste de quoi valider la chaîne.

---

## État des lieux (vérifié avant le plan)

- Backend (`backend/src/auth/`) : `/auth/register`, `/auth/login`, `/auth/refresh`,
  `/auth/logout` déjà implémentés (Prisma + bcrypt + JWT access/refresh).
  `JwtAuthGuard` est un guard global (`app.module.ts`), tout est protégé sauf les routes `@Public()`.
- **CORS non activé** dans `backend/src/main.ts` → un `fetch` depuis `localhost:5173` vers
  `localhost:3000` échoue tel quel. À ajouter avec `credentials: true` pour laisser passer
  le cookie `refreshToken`.
- Frontend (`frontend/src/App.tsx`) : aucune UI d'auth, aucun routing — l'échiquier Babylon
  s'affiche directement, sans aucune notion de session.
- Stack docker (`db`, `backend`, `frontend`) déjà up via `docker-compose.dev.yml`.

---

## Étapes

1. **Backend — activer CORS**
   Dans `main.ts`, ajouter `app.enableCors({ origin: 'http://localhost:5173', credentials: true })`.
   Sans ça, rien ne fonctionne depuis le navigateur.

2. **Frontend — composant `Register`**
   Formulaire brut (username / email / password) qui POST sur `/auth/register`,
   affiche le message ou l'erreur renvoyée par le backend.

3. **Frontend — composant `Login`**
   Formulaire brut (email / password) qui POST sur `/auth/login` avec
   `credentials: 'include'` (pour le cookie refresh), stocke l'`accessToken` reçu en state.

4. **Frontend — extraire l'échiquier dans un composant `ChessBoard`**
   Sortir le contenu actuel de `App.tsx` (canvas Babylon + worker) dans son propre composant.
   Le composant racine garde un state `"register" | "login" | "chess"` qui bascule la vue :
   register → login → chess après succès. Pas de garde de route, juste l'enchaînement visuel.

5. **Vérification DB**
   Après le register dans le navigateur, vérifier via `docker exec` + `psql` (ou Prisma Studio)
   que la ligne `User` existe bien avec un `passwordHash` hashé (bcrypt).

6. **Vérification login**
   Vérifier dans les devtools que l'`accessToken` est reçu dans la réponse JSON et que le
   cookie `refreshToken` (httpOnly) est bien posé, puis que la bascule vers l'échiquier se fait.

7. **Script de test rejouable**
   Compléter ce document avec la check-list "étape → action → résultat attendu" une fois
   l'implémentation faite, pour pouvoir reproduire le test facilement (soi-même ou un teammate).

---

## Hors scope

- Test automatisé (Playwright/Cypress) — uniquement du clic manuel dans le navigateur ici.
- Routing réel / garde de route protégée — juste un switch d'état React.
- Design/UX du flow d'auth — appartient au module "Standard User Management" (jmagand).
