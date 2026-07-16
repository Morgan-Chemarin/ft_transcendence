Ruenion

presentation du rust / wasm
explication algo

Excalidraw archi

PA :
- Remote : les websockets seront faisables !
- Defis :
    gestion du temps -> cote server
    timer
    regles : On prend une lib externe ? ou on recode ? TS pour PA ?
    probleme de connexion / deconexion (socket.io)

=> pour les regles et la validation de move, on prend une lib externe ou on la code nous ?

Jessy :
  - NEST.js : bien pour le back -> remote + structuration sur projet de groupe
  - Prisma a suivre

=> obj : prisma doc et a valider + bases de nest.js + doc swagger (probablement utile) + socket.io

Morgan :
 - React + tailwind : le plus pratique pour nous, wasm est compatible
 - un canva REACT avec le babylon.js dedans

=> Base de react, et tenter de commencer a relier avec jmagand

Matteo :
  - Babylon.js : documentation faite

=> remplir le canva pour connecter a react, Doc API + Possibilite de faire une vue 1ere personne

Olivier :
  - premiere implementation wasm ok

=> Poser les bases du web worker + voir comment on fait la communication bab -> wasm -> serv pour chaque move, un fen ?


STACK :
- Nest.js -> back :   Node.js est le moteur d'exécution JavaScript côté serveur. C'est une
plateforme bas niveau

  NestJS est un framework qui tourne sur Node.js. Il apporte une architecture
  opinionated (modules, controllers, services, injection de dépendances),
  similaire à Angular ou Spring Boot. Il génère du code structuré et scalable,
  idéal pour les projets d'équipe.

- Front : tailwind + react + vite
- Rust wasm -> minimax algo
- prisma ?
- node -> socket.io

Modules :
Oliv -> IA (2pts) -> finissable pour mi juin
Jessy -> Prisma (bdd basique) + debut back avec Morgan
Matteo -> Babylon.js
Morgan -> Setup react de base + link avec Jessy
PA -> debut de validation de move en TS ?

Livrable pour mecredi 3 juin : une page react qui reagit avec le babylon et le wasm, schema db clair
implementation basique pour bd / back / front
