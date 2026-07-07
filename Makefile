
TERM = terminator

# ============================================================
#  PROD stack  (docker-compose.yml)
# ============================================================

all: up

up:
	docker compose up --build -d

down:
	docker compose down

# quick restart — keeps volumes (DB) and images
re: down up

# remove containers + networks + orphans. Volumes and images are KEPT.
clean:
	docker compose down --remove-orphans

# clean + delete DB + delete project-built images for a fresh start.
fclean:
	docker compose down -v --rmi local --remove-orphans

# full rebuild from scratch.
fclean-re: fclean
	$(MAKE) up

# rebuild every image, no cache.
build:
	docker compose build --no-cache

# ============================================================
#  DEV stack  (docker-compose.dev.yml) — Vite hot-reload, wasm prebuilt
# ============================================================

# usable right away with a pre-verified test user (test@test.com / Test1234!),
# without the register + email-verification flow.
dev:
	docker compose -f docker-compose.dev.yml up --build -d

dev-down:
	docker compose -f docker-compose.dev.yml down

# quick restart — keeps DB and wasm volumes.
dev-re: dev-down
	$(MAKE) dev

# remove containers + networks + orphans. Volumes (DB/wasm) and images are KEPT.
dev-clean:
	docker compose -f docker-compose.dev.yml down --remove-orphans

# clean + volumes (DB/wasm) + project-built images. Destroys ONLY — does not re-up.
dev-fclean:
	docker compose -f docker-compose.dev.yml down -v --rmi local --remove-orphans

# hard reset dev: destroy everything (volumes included), then rebuild, migrate, seed.
dev-fclean-re: dev-fclean
	$(MAKE) dev

# rebuild + restart ONE dev service without touching volumes (DB safe).
# ex: make dev-build-backend / make dev-build-frontend
dev-build-%:
	docker compose -f docker-compose.dev.yml up -d --build $*

# ============================================================
#  Cross-stack / misc
# ============================================================

# destroy BOTH stacks (dev + prod): containers, volumes, orphans. Images are KEPT
# so the next `make` rebuilds from cache. Re-ups nothing.
# Use before switching stacks, e.g. `make nuke && make`.
nuke:
	docker compose -f docker-compose.dev.yml down -v --remove-orphans
	docker compose down -v --remove-orphans

status:
	docker compose ps
	docker compose ps -a

logs:
	docker compose logs -f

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
	docker compose -f docker-compose.dev.yml --profile tools up studio

migrate:
	docker compose -f docker-compose.dev.yml exec backend npx prisma migrate deploy

# Seeds a verified test user (test@test.com / Test1234!) so you can log in without
# going through the email-verification flow. Idempotent — safe to re-run.
seed:
	docker compose -f docker-compose.dev.yml exec backend node prisma/seed.js

# À lancer quand on modifie prisma/schema.prisma : crée une nouvelle migration.
migrate-dev:
	docker compose -f docker-compose.dev.yml exec backend npx prisma migrate dev

db-shell:
	docker compose -f docker-compose.dev.yml exec db psql -U user -d transcendence
# Dans psql :
# \dt             # → tables users, games, moves
# \dT             # → enum type "GameStatus"
# \q              # quitter


db-reset:
	docker compose -f docker-compose.dev.yml exec backend npx prisma migrate reset --force

.PHONY: all up down re clean fclean fclean-re build build-% \
	dev dev-down dev-re dev-clean dev-fclean dev-fclean-re dev-build-% \
	nuke status logs shell-% \
	prisma-generate seed migrate migrate-dev db-shell db-reset check-db
