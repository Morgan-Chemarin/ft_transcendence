
TERM = terminator

# ============================================================
#  PROD stack  (docker-compose.yml)
# ============================================================
COMPOSE     = docker compose -f docker-compose.yml
COMPOSE_DEV = docker compose -f docker-compose.dev.yml

all: up

# generate the self-signed TLS certs used by nginx (idempotent)
certs:
	./scripts/gen-certs.sh

# start the prod stack (build + run in background)
up: certs
	$(COMPOSE) up --build -d

# stop the prod stack, keeps volumes (db) intact
down:
	$(COMPOSE) down

# quick restart — keeps volumes (DB) and images
# rebuild + restart the prod stack without losing data (down then up)
# usage: after changing code / a Dockerfile, reload without starting from scratch
re: down up

# remove containers + networks + orphans. Volumes and images are KEPT.
clean:
	$(COMPOSE) down -v --remove-orphans

# same as clean, plus removes the images built by this compose file (scoped to this project only)
# usage: full reset before a clean rebuild (e.g. big Dockerfile/dependency change)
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

# start the dev stack (Vite hot-reload + prebuilt wasm) and apply Prisma migrations
dev:
	$(COMPOSE_DEV) up --build -d --remove-orphans --wait

# stop the dev stack, keeps volumes (db + wasm) intact
dev-down:
	$(COMPOSE_DEV) --profile tools down

# rebuild + restart the dev stack without losing data (db/wasm kept)
# usage: after changing code / a Dockerfile in dev, reload without starting from scratch
dev-re: dev-down dev

# stop the dev stack AND remove volumes (db + wasm lost)
# usage: start over with fresh db/wasm, without touching already built images
dev-clean:
	$(COMPOSE_DEV) --profile tools down -v --remove-orphans

# total reset: removes volumes (db + wasm) and dev images, then rebuilds and restarts everything (migrations included)
# usage: unsure about the state of the dev environment, start fresh in a single command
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

# open an interactive shell in container <name>, e.g. make shell-backend
shell-%:
	$(TERM) -e "bash -c 'docker compose exec -it $* sh; exec bash'"

# --- Prisma ------

# Regenerate the Prisma client ON THE HOST, for tsc / the IDE outside containers.
# (Inside containers it is already done at build time via backend/Dockerfile, and
#  `prisma migrate dev` re-runs it on its own — this target is host-only.)
prisma-generate:
	cd backend && npx prisma generate

check-db:
	xdg-open http://localhost:5555 >/dev/null 2>&1 &
	$(COMPOSE_DEV) --profile tools up studio

# apply already created Prisma migrations (run after dev-fclean, db-reset, or in prod after a pull)
migrate:
	$(COMPOSE_DEV) exec backend npx prisma migrate deploy

# Seeds a verified test user (test@test.com / Test1234!) so you can log in without
# going through the email-verification flow. Idempotent — safe to re-run.
seed:
	$(COMPOSE) -f docker-compose.dev.yml exec backend node prisma/seed.js

# run when prisma/schema.prisma is modified: creates a new migration.
migrate-dev:
	$(COMPOSE_DEV) exec backend npx prisma migrate dev

# open an interactive psql session on the dev db
db-shell:
	$(COMPOSE_DEV) exec postgres psql -U user -d transcendence_db
# In psql:
# \dt             # -> tables users, games, moves
# \dT             # -> enum type "GameStatus"
# \q              # quit

# full reset of the dev db (drop + remigrate via Prisma): data lost
db-reset:
	$(COMPOSE_DEV) exec backend npx prisma migrate reset --force

.PHONY: all up certs down re clean fclean fclean-re build build-% \
	dev dev-down dev-re dev-clean dev-fclean dev-fclean-re dev-build-% \
	down-all nuke nuke-hard status logs shell-% \
	prisma-generate seed migrate migrate-dev db-shell db-reset check-db
