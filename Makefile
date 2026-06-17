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

# Checks/installs local deps (npm backend+frontend, cargo chess-wasm)
check-deps:
	@bash scripts/check-deps.sh

up: check-deps
	docker compose up --build -d

down:
	docker compose down

re: down up

# using make dev gives Vite hotreload
dev: check-deps
	docker compose -f docker-compose.dev.yml up --build -d

dev-down:
	docker compose -f docker-compose.dev.yml down

dev-re: check-deps
	docker compose -f docker-compose.dev.yml down -v
	docker compose -f docker-compose.dev.yml up --build -d

status:
	docker compose ps
	docker compose ps -a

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


# --- Prisma ------

check-db:
	cd backend && npx prisma studio && xdg-open "http://localhost:5555 && cd .."

migrate:
	docker compose -f docker-compose.dev.yml exec backend npx prisma migrate dev

db-shell:
	docker compose -f docker-compose.dev.yml exec db psql -U user -d transcendence
# Dans psql :
# \dt             # → tables users, games, moves
# \dT             # → enum type "GameStatus"
# \q              # quitter


db-reset:
	docker compose -f docker-compose.dev.yml exec backend npx prisma migrate reset --force

.PHONY: migrate db-shell db-reset check-db check-deps all up down re dev dev-down dev-re status logs build clean shell-% logs-%
