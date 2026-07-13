# GDPR — checklist pour clôturer le module (oelleaum)

Objectif : finir le Minor GDPR aujourd'hui, en version **défendable** (cf. le dossier
4-blocs dans `gdpr.md`). État après la session : le strip du replay et la doc sont
déjà en place. Reste ci-dessous, dans l'ordre.

---

## ✅ Déjà fait (dans cette session)

- `anonymize()` : ajout du `game.updateMany({ status:'FINISHED', OR:[whiteId,blackId] }, { moves:[], fen:[] })`
  dans la transaction. → les games restent (stat de l'adversaire), le replay est effacé.
- `exportData()` : `select` étendu (`emailVerified`, `googleId`, `avatarUrl`, `status`,
  `friendsSent`, `friendsReceived`) → export Art. 15 complet.
- `gdpr.md` : §0 conformité au sujet (mapping des 4 bullets IV.8), section ré-identification
  en dossier de défendabilité, dérive doc↔code corrigée, §4.E (bullets requis).

## ⚠️ REQUIS par le sujet (IV.8) — les 2 bullets manquants

Le module RGPD est sous **IV.8 Data & Analytics**, 4 bullets. 2 ne sont pas remplis :

### ⬜ 1a. « Data deletion **with confirmation** » — **FRONT, reste à faire (Momo)**
Aujourd'hui `DELETE /users/me` anonymise direct. Ajouter une confirmation : modale front
(retaper le username / "DELETE") au minimum. Back peut rester one-shot. **Seul reliquat du
module** — côté back tout est fait.

### ✅ 1b. « **Confirmation emails** for data operations » — **FAIT**
`MailService` câblé dans `exportData` + `anonymize`. Mail **après commit** (best-effort,
`send()` avale ses erreurs → un échec n'annule jamais l'effacement) ; `email` **capturé
avant** la transaction (skip si null). Transport **MailDev** par défaut (flag
`MAIL_TRANSPORT`, Resend derrière pour la prod). Vérifié bout-en-bout (register → export →
delete, mails vus dans MailDev, destinataire = vrai user, plus de `to: TEST_EMAIL`).

## ✅ 2. Purger les logs qui gardent `id ↔ email/token` — **FAIT**

Les `logger.debug` de `mail.service.ts` qui imprimaient destinataire + token sont
supprimés (réécriture via un helper `send()` qui ne logge que subject + transport).
Vérifié : l'email réel apparaît **0 fois** dans les logs app après un run complet.

## ✅ 3. Vérifier le comportement en vrai (pas que les tests) — **FAIT**

```bash
# 1. login -> TOKEN
# 2. jouer/seed une partie FINISHED entre user A et user B
# 3. export avant
curl -H "Authorization: Bearer $TOKEN_A" http://localhost:3000/users/me/gdpr
# 4. anonymiser A
curl -X DELETE -H "Authorization: Bearer $TOKEN_A" http://localhost:3000/users/me
# 5. en base : la game existe toujours, result intact, mais moves=[] et fen=[]
#    et côté B, la partie est là (result), l'adversaire s'affiche deleted_<uuid>
```

À asserter : game présente + `result` intact + `moves`/`fen` vides + `friendship`
supprimées + tokens supprimés + fichier avatar supprimé.

## ⬜ 4. (Si le temps) e2e — `backend/test/gdpr.e2e-spec.ts`

Le cas qui prouve tout à l'évaluateur (cf. `gdpr.md` §3, case 3) :
`DELETE` anonymise, wipe tokens+friendships, retire l'avatar, **garde** les games
mais `moves`/`fen` vides sur les FINISHED. supertest + jest sont déjà câblés.

---

## Hors "aujourd'hui" mais à tracer (dépendances, pas ton code)

- **Front** : boutons "Exporter mes données" / "Supprimer mon compte" branchés sur les
  3 routes. À synchroniser avec Momo. (séparé du module)
- **Route d'affichage historique sur le profil** : `me`-only, pur Prisma = ta zone ORM
  (ou Syj). **Contrainte défendabilité** : ne jamais exposer les adversaires d'un user
  anonymisé (cf. invariant bloc 4). À faire seulement si vous affichez l'historique.
- **Chat / `Message`** : quand le modèle existe, il entre dans l'inventaire PII →
  export + wipe à l'anonymisation. Voir `gdpr-handoff-mate.md`.
- **Coordination PA/Syj** : GDPR mute désormais des lignes `Game`. Voir
  `gdpr-handoff-mate.md`.
