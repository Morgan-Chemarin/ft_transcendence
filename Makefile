
all: up

up:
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

.PHONY: all up down restart logs build clean re wasm
