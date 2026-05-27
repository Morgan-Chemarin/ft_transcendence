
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

wasm:
	cd chess-wasm && wasm-pack build --target web

.PHONY: all up down restart logs build clean re wasm
