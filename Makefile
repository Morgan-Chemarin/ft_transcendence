
WASM_OUT := chess-wasm/pkg/chess_wasm.js

# ─── WASM ────────────────────────────────────────────────────────────────────

$(WASM_OUT):
	cd chess-wasm && \
	  cargo build --target wasm32-unknown-unknown --release && \
	  wasm-bindgen target/wasm32-unknown-unknown/release/chess_wasm.wasm \
	    --out-dir pkg --target web

wasm: $(WASM_OUT)

# ─── DOCKER ──────────────────────────────────────────────────────────────────

all: up

up: wasm
	docker compose up --build -d

down:
	docker compose down

restart: down up

status:
	docker compose ps

build-%:
	docker compose up -d --build $*

shell-%:
	$(TERM) -e sh -c 'docker compose exec $* sh'

logs:
	docker compose logs -f $(s)

build:
	docker compose build --no-cache

clean:
	docker compose down -v --remove-orphans

re: clean up

# Force recompilation WASM + restart
wasm-re:
	rm -rf chess-wasm/pkg
	$(MAKE) up


.PHONY: all up down restart logs build clean re wasm
