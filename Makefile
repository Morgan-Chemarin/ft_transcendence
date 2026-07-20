
TERM = terminator

# ============================================================
#  PROD stack  (docker-compose.yml)
# ============================================================
COMPOSE     = docker compose -f docker-compose.yml
COMPOSE_DEV = docker compose -f docker-compose.dev.yml

all: up

# start the prod stack (build + run in background).
# Stops the dev stack first: both stacks share container names + host ports and
# are mutually exclusive, so `make` is a self-contained switch from any state.
up: certs
	-$(COMPOSE_DEV) --profile tools down --remove-orphans
	$(COMPOSE) up --build -d

# stop the prod stack, keeps volumes (db) intact
down:
	$(COMPOSE) down

# quick restart — keeps volumes (DB) and images
re: down up

# remove containers + networks + orphans. Volumes and images are KEPT.
clean:
	$(COMPOSE) down -v --remove-orphans

# same as clean, plus removes the images built by this compose file (scoped to this project only)
fclean:
	$(COMPOSE) down -v --rmi all --remove-orphans

# full rebuild from scratch.
fclean-re: fclean
	$(MAKE) up

# rebuild prod images without cache (useful after a Dockerfile change or a dependency not updating)
build:
	$(COMPOSE) build --no-cache

# ============================================================
#  DEV stack  (docker-compose.dev.yml) — Vite hot-reload, wasm prebuilt
# ============================================================

# start the dev stack (Vite hot-reload + prebuilt wasm) + Prisma Studio, and apply
# Prisma migrations. Stops the prod stack first (mutually exclusive, see `up`).
dev:
	-$(COMPOSE) down --remove-orphans
	$(COMPOSE_DEV) --profile tools up --build -d --remove-orphans --wait
	@echo "Access Prisma Studio on http://localhost:5555"

# stop the dev stack, keeps volumes (db + wasm) intact
dev-down:
	$(COMPOSE_DEV) --profile tools down

# rebuild + restart the dev stack without losing data (db/wasm kept)
dev-re: dev-down dev

# stop the dev stack AND remove volumes (db + wasm lost)
dev-clean:
	$(COMPOSE_DEV) --profile tools down -v --remove-orphans

# total reset: removes volumes (db + wasm) and dev images, then rebuilds and restarts everything (migrations included)
dev-fclean:
	$(COMPOSE_DEV) --profile tools down -v --rmi all --remove-orphans

# show the state of the dev containers
dev-status:
	$(COMPOSE_DEV) ps -a

# follow the logs of all dev containers live
dev-logs:
	$(COMPOSE_DEV) logs -f

# rebuild dev images without cache
dev-build:
	$(COMPOSE_DEV) build --no-cache

# ============================================================
#  Cross-stack / misc
# ============================================================

# generate the self-signed TLS certs used by nginx (idempotent)
certs:
	./scripts/gen-certs.sh

# stop BOTH stacks (dev + prod), keep volumes + images (quick context switch)
down-all:
	-$(COMPOSE_DEV) --profile tools down --remove-orphans
	-$(COMPOSE) down --remove-orphans

# destroy BOTH stacks (dev + prod): containers, volumes, orphans. Images are KEPT
# so the next `make` rebuilds from cache. Re-ups nothing.
# Use before switching stacks, e.g. `make nuke && make`.
nuke:
	-$(COMPOSE_DEV) --profile tools down -v --remove-orphans
	-$(COMPOSE) down -v --remove-orphans

# scorched earth: both stacks + their images + the build cache.
# `docker builder prune` is what clears the Rust/cargo BuildKit cache — the real
# hard clean, since `--no-cache` alone doesn't touch it.
nuke-hard: nuke
	-$(COMPOSE_DEV) --profile tools down --rmi all
	-$(COMPOSE) down --rmi all
	docker builder prune -f

# show the state of the prod containers (up / exited / restarting...)
status:
	$(COMPOSE) ps -a

# follow the logs of all prod containers live
logs:
	$(COMPOSE) logs -f

# open an interactive shell in a PROD container <name>, e.g. make shell-backend
shell-%:
	$(TERM) -e "bash -c '$(COMPOSE) exec -it $* sh; exec bash'"

# open an interactive shell in a DEV container <name>, e.g. make shell-dev-backend
shell-dev-%:
	$(TERM) -e "bash -c '$(COMPOSE_DEV) exec -it $* sh; exec bash'"

# --- Prisma ------

# Regenerate the Prisma client ON THE HOST, for tsc / the IDE outside containers.
# (Inside containers it is already done at build time via backend/Dockerfile, and
#  `prisma migrate dev` re-runs it on its own — this target is host-only.)
prisma-generate:
	cd backend && npx prisma generate

check-db:
	-$(COMPOSE) down --remove-orphans
	$(COMPOSE_DEV) --profile tools up -d studio
	@echo "Access Prisma Studio on http://localhost:5555"

# apply already created Prisma migrations to the PROD db (run in prod after a pull).
# The dev stack applies pending migrations on its own at `make dev` (backend Dockerfile CMD).
migrate:
	$(COMPOSE) exec backend npx prisma migrate deploy

# Seeds a verified test user (test@test.com / Test1234!) so you can log in without
# going through the email-verification flow.
seed:
	$(COMPOSE) exec backend node prisma/seed.js

seed-dev:
	$(COMPOSE_DEV) exec backend node prisma/seed.js

# run when prisma/schema.prisma is modified: creates a new migration.
# Requires the DEV stack running (`make dev`): only dev bind-mounts ./backend/prisma,
# so the generated migration is written back to the repo. Errors out if dev is down.
migrate-dev:
	$(COMPOSE_DEV) exec backend npx prisma migrate dev

# open an interactive psql session on the dev db
db-shell:
	$(COMPOSE_DEV) exec postgres psql -U user -d transcendence_db
# In psql:
# \dt             # -> tables User, Game, RefreshToken, Friendship, Message, Block
# \dT             # -> enum type "GameStatus"
# \q              # quit

# full reset of the dev db (drop + remigrate via Prisma): data lost
db-reset:
	$(COMPOSE_DEV) exec backend npx prisma migrate reset --force

.PHONY: all up certs down re clean fclean fclean-re build \
	dev dev-down dev-re dev-clean dev-fclean dev-status dev-logs dev-build \
	down-all nuke nuke-hard status logs \
	prisma-generate check-db migrate seed seed-dev migrate-dev db-shell db-reset
