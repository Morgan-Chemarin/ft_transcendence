# Infrastructure

The project runs as two Docker Compose stacks — **dev** (hot reload) and **prod** (static build). Both stacks have three services: a NestJS backend, a React/Vite frontend, and a chess bot compiled from Rust to WebAssembly. The WASM compilation is baked into the frontend image at build time — there is no separate bot service. The `Makefile` at the repo root is the single entry point for all operations.

---

## Must Have

- Docker with Compose v2 (`docker compose` not `docker-compose`)
- `make`

---

## Must Know — Commands

| Command | What it does |
|---|---|
| `make dev` | Start the dev stack with hot reload on `localhost:5173` |
| `make dev-re` | Tear down + rebuild dev from scratch (volumes included) |
| `make` / `make re` | Start / rebuild the prod stack |
| `make dev-down` / `make down` | Stop the containers |
| `make logs` | Tail logs for the prod stack |

> **After any change to `chess-bot/` or the Dockerfiles, use `make dev-re`, not `make dev`.**
> The WASM artifact lives in a named Docker volume that Docker will not refresh on a simple rebuild — see the gotcha section below.

---

## File Map

```
docker-compose.yml          prod stack
docker-compose.dev.yml      dev stack (hot reload + named volume for WASM)
frontend/Dockerfile.dev     2-stage: compile WASM → Vite dev server  (port 5173)
frontend/Dockerfile.prod    2-stage: compile WASM → vite build + preview  (port 5173)
backend/Dockerfile          multi-stage: target=dev runs start:dev, target=prod builds + prunes
chess-bot/                  Rust source for the chess engine, compiled to WASM inside the frontend image
Makefile                    single entry point for all docker compose commands
frontend/vite.config.ts     Vite config — sets port 5173 for both dev server and preview
```

---

## Dev vs Prod — why two compose files

### Dev (`docker-compose.dev.yml`)

- `npm run dev` runs `vite`, which serves with hot module replacement on **port 5173**
- `./backend/src` and `./frontend/src` are bind-mounted into their containers so file changes are picked up instantly without rebuilding
- The compiled WASM lives in a named Docker volume (`frontend_wasm`) mounted at `/app/src/wasm`. This protects it from the `./frontend/src` bind mount, which would otherwise shadow the entire `src/` folder and hide the WASM files that were baked into the image

### Prod (`docker-compose.yml`)

- The frontend image runs `vite build` then serves the static output with `vite preview` on **port 5173**
- No bind mounts — the image is self-contained
- The backend runs `npm run build` followed by `npm prune --omit=dev` to strip devDependencies from the final image

Both stacks expose **port 5173** for the frontend and **port 3000** for the backend.

> **Why `vite preview` and not a real web server?**
> `vite preview` is a lightweight static server built into Vite, good enough for local testing of the production build. It is not intended for a real production deployment.

---

## The WASM Build

The chess engine (`chess-bot/`) is written in Rust and compiled to WebAssembly **inside Stage 1 of the frontend Dockerfile**, not as a separate service. This keeps the runtime image lean (no Rust toolchain at runtime) and avoids Docker Compose orchestration complexity.

Because the Dockerfile needs access to `chess-bot/` which lives outside `frontend/`, the **build context for the frontend service is the repo root (`.`)**, not `./frontend`. Teammates should not change this.

```
# Dockerfile (Stage 1)
COPY chess-bot/ .                             # copy Rust source
RUN cargo build --target wasm32-unknown-unknown --release
RUN wasm-bindgen ... --out-dir pkg --target web

# Dockerfile (Stage 2)
COPY --from=wasm-builder /app/pkg ./src/wasm/ # copy compiled artefacts
```

The generated files (`chess_bot.js`, `chess_bot_bg.wasm`, `chess_bot.d.ts`) land in `frontend/src/wasm/` inside the image and are imported by the web worker at runtime.

**Image naming** — both compose files set explicit image names (`ft_transcendence-frontend-dev` / `ft_transcendence-frontend-prod`). Without this, Docker generates the same tag for both and whichever was built last wins, causing the wrong server mode (dev vs preview) to run.

**wasm-bindgen version** — pinned to `0.2.101` in both Dockerfiles, matching `chess-bot/Cargo.lock`. If you bump `wasm-bindgen` in `Cargo.toml`:
```bash
cargo update -p wasm-bindgen   # updates Cargo.lock
# then update both Dockerfiles:
# RUN cargo install wasm-bindgen-cli --version <new-version>
```

---

## Gotcha — Stale WASM Volume

In dev, Docker uses a **named volume** (`frontend_wasm`) for `/app/src/wasm`. Docker seeds a named volume from the image only on first creation. On subsequent `make dev` runs, the old volume is reused — even after a full `--build`.

**Use `make dev-re`** any time WASM-related files change. It runs `docker compose down -v` before rebuilding, which destroys the volume and forces Docker to reseed it from the new image.
