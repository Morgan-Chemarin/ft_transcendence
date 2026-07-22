# Rust -> WASM (shared by dev and prod)
FROM rust:1.96-alpine AS wasm-builder
RUN apk add --no-cache musl-dev
RUN rustup target add wasm32-unknown-unknown
RUN cargo install wasm-bindgen-cli --version 0.2.122
WORKDIR /app
COPY chess-engine/ .
# WASM_CARGO_FLAGS selects the build variant:
#   ""                     -> default features -> `debug-stats` ON  (make dev)
#   "--no-default-features" -> `debug-stats` OFF, move-only, max perf (make / prod)
# The dev compose leaves it empty; the prod compose passes --no-default-features.
ARG WASM_CARGO_FLAGS=""
# target/ and the cargo registry live in a persistent build cache, so cargo does
# real incremental builds and only recompiles what changed. Copy the .wasm out
# because the cache mount isn't kept in the image layer.
RUN --mount=type=cache,target=/app/target \
    --mount=type=cache,target=/usr/local/cargo/registry \
    cargo build --release --target wasm32-unknown-unknown ${WASM_CARGO_FLAGS} \
    && cp target/wasm32-unknown-unknown/release/chess_engine.wasm .
RUN wasm-bindgen chess_engine.wasm --out-dir pkg --target web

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
COPY --from=wasm-builder /app/pkg /opt/wasm
CMD ["sh", "-c", "mkdir -p src/wasm && cp -f /opt/wasm/* src/wasm/; exec npm run dev -- --host"]

FROM node-base AS build
RUN npm run build

# prod: nginx serves the static bundle and reverse-proxies the backend.
FROM nginx:alpine AS prod
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80 443
CMD ["nginx", "-g", "daemon off;"]
