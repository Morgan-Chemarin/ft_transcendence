# ── Stage 1 : compilation Rust → WASM ────────────────────────────────────────
FROM rust:1.95-alpine AS wasm-builder
RUN apk add --no-cache musl-dev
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
# RUN apk add npm --no-cache npm
# RUN npm install
COPY frontend/ .
COPY --from=wasm-builder /chess/pkg ./src/wasm
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host"]
