# GDPR ↔ reste de l'équipe — ce dont j'ai besoin de vous

De : oelleaum (GDPR). Ce n'est **pas** du code à écrire pour moi — c'est un ping de
coordination + un contrat à respecter pour que l'anonymisation reste défendable.

---

## 1. PA / Syj (owners de la persistance `Game`) — un ping

À l'effacement RGPD (`gdpr.service.anonymize`), je **mute** maintenant des lignes `Game` :

```ts
game.updateMany({
  where: { status: 'FINISHED', OR: [{ whiteId: id }, { blackId: id }] },
  data: { moves: [], fen: [] },
});
```

Je garde `result`, dates, timings et les FK (pour l'historique de l'adversaire), je vide
juste le replay du joueur qui part. **Question pour vous :** est-ce qu'un truc chez vous
**relit `moves`/`fen` d'une partie `FINISHED`** (replay, analyse post-partie) ? A priori
non — le live tourne sur `status: ACTIVE`. Si oui, on en parle. Je filtre déjà `FINISHED`
pour ne jamais toucher une partie en cours.

## 2. Contrat pour quiconque affiche l'historique de parties (invariant)

⚠️ **Ne jamais servir l'historique d'un user *anonymisé* (`anonymized = true`).** Sa liste
de parties énumérerait tous ses vrais adversaires + dates en un seul endroit → des tiers
pourraient le ré-identifier. Pour **tous les autres** users, l'historique peut nommer les
adversaires librement (détail dans `gdpr.md` → dossier de défendabilité, bloc 4).

- Afficher ton propre historique, où un adversaire supprimé apparaît `deleted_<uuid>` = OK.
- Afficher l'historique **d'un user anonymisé** (= la liste de SES adversaires) = interdit.

En pratique : `me`-only satisfait ça gratuitement (un anonymisé ne peut plus se logger, donc
son `me` n'est jamais servi). Si vous faites un `GET /:username/games` public, renvoyez juste
**404/vide quand la cible est `anonymized`** — et vous pouvez montrer l'historique de tous
les autres avec les noms d'adversaires.

## 3. Syj (chat) — le modèle `Message` entre dans le périmètre GDPR

Dès que tu crées `Message` (aujourd'hui juste `// sentMessages` commenté dans le schéma),
c'est de la donnée perso. Il faut donc, de mon côté, que je le branche dans :

- **l'export** (`exportData` → ajouter les messages au `select`),
- **l'anonymisation** (`anonymize` → `deleteMany`/anonymiser les messages du user).

**Ce que je te demande :** quand tu figes le schéma `Message`/`Block`, **ping-moi** avec
les champs. Toute table portant de la donnée perso doit être enregistrée dans l'inventaire
PII de `gdpr.md` → exposée à l'export → wipée à la deletion. C'est la règle qui garde GDPR
défendable : si tu ajoutes un champ perso sans me le dire, l'export part en silence obsolète.

## 4. Route de lecture historique (si vous l'affichez) — petit, à répartir

`GET /users/me/games` (paginé) n'existe pas encore (le module game est WS-only). C'est du
pur Prisma (~40 lignes), `me`-only. À faire par moi (zone ORM) ou toi selon ce qui vous
arrange — ce **n'est pas** un prérequis de ma GDPR (mon export lit les games en direct).
Uniquement si vous voulez l'afficher sur le profil.
