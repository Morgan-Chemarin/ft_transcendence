
TERM = terminator

COMPOSE     = docker compose -f docker-compose.yml
COMPOSE_DEV = docker compose -f docker-compose.dev.yml

all: up

# --- Prod ---

# start the prod stack (build + run in background)
up:
	$(COMPOSE) up --build -d

# stop the prod stack, keeps volumes (db) intact
down:
	$(COMPOSE) down

# rebuild + restart the prod stack without losing data (down then up)
# usage: after changing code / a Dockerfile, reload without starting from scratch
re: down up

# using make dev gives Vite hotreload and wasm prebuilt
dev:
	docker compose -f docker-compose.dev.yml up --build -d
	$(MAKE) migrate

dev-down:
	docker compose -f docker-compose.dev.yml down

# this do not erase db or wasm
dev-re:
	docker compose -f docker-compose.dev.yml up --build -d
	$(MAKE) migrate

# total clean : containers, volumes (db and wasm)
dev-fclean:
	docker compose -f docker-compose.dev.yml down -v
	docker compose -f docker-compose.dev.yml up --build -d
	$(MAKE) migrate

status:
	docker compose ps
	docker compose ps -a

logs:
	docker compose logs -f

build:
	docker compose build --no-cache

clean:
	$(COMPOSE) down -v --remove-orphans

# same as clean, plus removes the images built by this compose file (scoped to this project only)
# usage: full reset before a clean rebuild (e.g. big Dockerfile/dependency change)
fclean:
	$(COMPOSE) down -v --rmi all --remove-orphans

# show the state of the prod containers (up / exited / restarting...)
status:
	$(COMPOSE) ps -a

# follow the logs of all prod containers live
logs:
	$(COMPOSE) logs -f

# rebuild prod images without cache (useful after a Dockerfile change or a dependency not updating)
build:
	$(COMPOSE) build --no-cache

# --- Dev ---

# start the dev stack (Vite hot-reload + prebuilt wasm) and apply Prisma migrations
dev:
	$(COMPOSE_DEV) up --build -d
	$(MAKE) migrate

# stop the dev stack, keeps volumes (db + wasm) intact
dev-down:
	$(COMPOSE_DEV) down

# rebuild + restart the dev stack without losing data (db/wasm kept)
# usage: after changing code / a Dockerfile in dev, reload without starting from scratch
dev-re: dev-down dev

# stop the dev stack AND remove volumes (db + wasm lost)
# usage: start over with fresh db/wasm, without touching already built images
dev-clean:
	$(COMPOSE_DEV) down -v --remove-orphans

# total reset: removes volumes (db + wasm) and dev images, then rebuilds and restarts everything (migrations included)
# usage: unsure about the state of the dev environment, start fresh in a single command
dev-fclean:
	$(COMPOSE_DEV) down -v --rmi all --remove-orphans
	$(COMPOSE_DEV) up --build -d
	$(MAKE) migrate

# show the state of the dev containers
dev-status:
	$(COMPOSE_DEV) ps -a

# follow the logs of all dev containers live
dev-logs:
	$(COMPOSE_DEV) logs -f

# rebuild dev images without cache
dev-build:
	$(COMPOSE_DEV) build --no-cache

# open an interactive shell in container <name>, e.g. make shell-backend
shell-%:
	$(TERM) -e "bash -c 'docker compose exec -it $* sh; exec bash'"

# --- Prisma ------

# open Prisma Studio (db GUI) at http://localhost:5555
check-db:
	xdg-open http://localhost:5555 >/dev/null 2>&1 &
	$(COMPOSE_DEV) --profile tools up studio

# apply already created Prisma migrations (run after dev-fclean, db-reset, or in prod after a pull)
migrate:
	$(COMPOSE_DEV) exec backend npx prisma migrate deploy

# run when prisma/schema.prisma is modified: creates a new migration.
migrate-dev:
	$(COMPOSE_DEV) exec backend npx prisma migrate dev

# open an interactive psql session on the dev db
db-shell:
	$(COMPOSE_DEV) exec db psql -U user -d transcendence
# In psql:
# \dt             # -> tables users, games, moves
# \dT             # -> enum type "GameStatus"
# \q              # quit


# full reset of the dev db (drop + remigrate via Prisma): data lost
db-reset:
	$(COMPOSE_DEV) exec backend npx prisma migrate reset --force

.PHONY: migrate migrate-dev db-shell db-reset check-db all up down re dev dev-down dev-re \\
		dev-fclean status logs build clean fclean shell-% dev-clean dev-status dev-logs dev-build
       
