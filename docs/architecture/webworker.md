
# Web Workers
 
## 1. What is a webworker ?

In a browser, a standard html/css/js index.html only allow one mono-threaded js execution. Everything runs in this thread so a long operation (such as a minimax search) would block everything running on this mono-thread : including the UI. 

So, we want our bot to run in a webworker to prevent this ui freeze. The cons are : we cant interact with the DOM directly, thus we need to postmessage and onmessage


```
Thread principal (UI)          Worker thread
┌─────────────────┐            ┌─────────────────────┐
│ React / Babylon │            │  chess.worker.ts     │
│                 │──postMsg──▶│  init WASM           │
│                 │◀──postMsg──│  get_bot_move(fen)   │
└─────────────────┘            └─────────────────────┘
```

## 2. Usefull function provided by https://developer.mozilla.org/fr/docs/Web/API/Web_Workers_API/Using_web_workers

new Worker(url)          → we instantiate a worker at startup only once
worker.postMessage(data) → send a msg to worker (in our case : the fen of the actual board)
self.onmessage = fn      → the worker receive the msg (fen), here our wasm code can use it
self.postMessage(data)   → the worker use also postMessage to send back the bot answer to the server
worker.onmessage = fn    → we must declare a function to trigger when the main thread receive the msg
worker.terminate()       → if we don't need the worker annymome (usefull if we have a switch button for PVP / PVbot)

/!\ : Pas sur : Le worker **persiste entre les messages** : l'état (ex. WASM déjà chargé) est conservé d'un appel à l'autre.

using postmessage, we copy the data (a string is ok to copy, it can't exceed a certain amount of characters) -> we cant send function or class cause it uses the structured_clone_algorithm


### Sécurité : filtrer par origine
```typescript
// Dans une page web standard (pas un worker), on peut filtrer l'expéditeur :
window.addEventListener("message", (e) => {
  if (e.origin !== "https://mon-domaine.com") return;
  // traiter e.data
});
```

We might want this security later 

## 4. Error handling
 
```typescript
worker.onerror = (e: ErrorEvent) => {
  console.error("Worker error:", e.message, "at", e.filename, "line", e.lineno);
};
```

We must catch the error from the main thread cause de worker cant use console.log ? not sure here


Je dois revenir ici pour plus de doc !

## 5. Worker avec module ES (type: "module")
 
```typescript
const worker = new Worker(new URL("./chess.worker.ts", import.meta.url), {
  type: "module", // Active les imports ES dans le worker
});
```
 
Sans `type: "module"`, les `import` ne sont pas disponibles dans le worker. Vite gère la compilation automatiquement.



## 6. How worker will integrate in the process loop for a move ?
7. 
```
Clic bouton (DOM / Babylon)
  └─▶ React send the move to server to validation in ANY CASE  [thread principal]
    └─▶ Server validate the move and send back the new fen
        └─▶ self.onmessage                 [chess.worker.ts]
              ├─ await wasmReady (1 fois) -> if we didnt ran the bot so far
              ├─ get_bot_move(fen)          [code Rust via WASM]
              └─▶ self.postMessage({ move })
                    └─▶ worker.onmessage   [thread principal]
                          └─ affiche le move dans le DOM / React
                  
```

## 7. Circuit complet visé
 
```
Babylon click
  └─▶ React state / event
        └─▶ HTTP POST /api/move  (server)
              └─▶ réponse JSON { fen }
                └─▶ SI c'est du PVP : on attend le move du joueur actif 
                └─▶ SI c'est du PVbot : from React : worker.postMessage({ fen }) 
                    └─▶ worker.postMessage({ fen })
                          └─▶ get_bot_move(fen)  [WASM / Rust]
                                └─▶ React reçoit { move }
                                      └─▶ affichage du coup
```


### Import du WASM dans Vite
 
```typescript
import init, { get_bot_move } from "./wasm/chess_wasm.js";
import wasmUrl from "./wasm/chess_wasm_bg.wasm?url"; // URL résolue par Vite
```
 
Le suffixe `?url` dit à Vite de ne pas bundler le `.wasm` mais de retourner son URL finale (utile car les workers ont leur propre scope de résolution de modules).

### pour faire une recommandation de move, on peut ajouter un worker en plus probablement


Sources

- [MDN — Using Web Workers](https://developer.mozilla.org/fr/docs/Web/API/Web_Workers_API/Using_web_workers)
- [MDN — postMessage](https://developer.mozilla.org/fr/docs/Web/API/Worker/postMessage)
- [MDN — Structured clone algorithm](https://developer.mozilla.org/fr/docs/Web/API/Web_Workers_API/Structured_clone_algorithm)
- [Vite — Web Workers](https://vitejs.dev/guide/features.html#web-workers)
- [wasm-bindgen — Web Worker integration](https://rustwasm.github.io/wasm-bindgen/examples/wasm-in-web-worker.html)
