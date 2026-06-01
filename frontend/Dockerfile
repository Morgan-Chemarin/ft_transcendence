# On fait du multi stage building : d'abord on compile tout le rust, puis ont lance simplement le container front avec le rust deja pret
#
# Stage 1 :
#
# On a besoin de la target wasm32 pour rustup (compiler pour du web)
# On a besoin de wasm-bindgen-cli (glue code JS/Rust pour passer des types -> JS peut call des fonctions rust avec ces types)
#
# d'abord on copie notre code source rust a compiler dans le container
# on build avec web comme target, et avec les optimisations release
# le make devrait avoir un mode debug et opti !
# on lance la generation du glue code
#
# Stage 2 :
#
# on install npm
# on recupere du wasm-builder stage le code compile en wasm
# on run npm
#
# ── Stage 1 : compilation Rust → WASM ────────────────────────────────────────
FROM rust:1.95-alpine AS wasm-builder
RUN rustup target add wasm32-unknown-unknown
RUN cargo install wasm-bindgen-cli
WORKDIR /chess
COPY chess-wasm/ .
RUN cargo build --target wasm32-unknown-unknown --release
RUN wasm-bindgen \
    target/wasm32-unknown-unknown/release/chess_wasm.wasm \
    --out-dir pkg --target web

# ── Stage 2 : frontend Node.js ────────────────────────────────────────────────
FROM node:20-alpine
WORKDIR /app
COPY frontend/package*.json ./
RUN npm install
# RUN React deps to add here 
COPY frontend/ .
COPY --from=wasm-builder /chess/pkg ./src/wasm
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host"]
