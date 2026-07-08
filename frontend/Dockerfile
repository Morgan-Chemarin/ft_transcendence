# Rust -> WASM (shared by dev and prod)
FROM rust:1.96-alpine AS wasm-builder
RUN apk add --no-cache musl-dev
RUN rustup target add wasm32-unknown-unknown
RUN cargo install wasm-bindgen-cli --version 0.2.122
WORKDIR /app
COPY chess-bot/ .
# target/ and the cargo registry live in a persistent build cache, so cargo does
# real incremental builds and only recompiles what changed. Copy the .wasm out
# because the cache mount isn't kept in the image layer.
RUN --mount=type=cache,target=/app/target \
    --mount=type=cache,target=/usr/local/cargo/registry \
    cargo build --release --target wasm32-unknown-unknown \
    && cp target/wasm32-unknown-unknown/release/chess_bot.wasm .
RUN wasm-bindgen chess_bot.wasm --out-dir pkg --target web

# Node base (shared by dev and prod)
FROM node:26-alpine AS node-base
WORKDIR /app
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ .
COPY --from=wasm-builder /app/pkg ./src/wasm/
EXPOSE 5173

# dev: Vite hot-reload server
FROM node-base AS dev
# The src/wasm volume survives rebuilds and can hold an outdated wasm. Keep a
# copy of the freshly built one here and re-copy it into src/wasm at each start.
COPY --from=wasm-builder /app/pkg /opt/wasm
CMD ["sh", "-c", "cp -f /opt/wasm/* src/wasm/ 2>/dev/null; exec npm run dev -- --host"]

# prod: static build + preview
FROM node-base AS prod
RUN npm run build
CMD ["npm", "run", "preview", "--", "--host"]
