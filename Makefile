# Lancer le projet (prod)
# make

# Lancer en dev (hot reload, WASM pré-buildé)
# make dev

# Recompiler le WASM quand chess-wasm/ change
# make wasm

# Couper
# make down
# make dev-down

# Voir les logs
# make logs

# Rebuild propre depuis zéro
# make re
# make dev-re

TERM = terminator

all: up

up:
	docker compose up --build -d

down:
	docker compose down

re: down up

# using make dev gives Vite hotreload
dev:
	docker compose -f docker-compose.dev.yml up --build -d

dev-down:
	docker compose -f docker-compose.dev.yml down

dev-re:
	docker compose -f docker-compose.dev.yml down -v
	docker compose -f docker-compose.dev.yml up --build -d

# Use when chess-wasm changed
wasm:
	cd chess-wasm && cargo build --target wasm32-unknown-unknown --release
	wasm-bindgen chess-wasm/target/wasm32-unknown-unknown/release/chess_wasm.wasm \
		--out-dir chess-wasm/pkg --target web


status:
	docker compose ps

logs:
	docker compose logs -f

build:
	docker compose build --no-cache

clean:
	docker compose down -v --remove-orphans

fclean: down
	docker image prune -a

shell-%:
	$(TERM) -e "bash -c 'docker compose exec -it $* sh; exec bash'"

.PHONY: all up down re dev dev-down dev-re wasm status logs build clean shell-% logs-%
