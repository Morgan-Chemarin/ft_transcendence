
TERM = terminator

all: up

up:
	docker compose up --build -d

down:
	docker compose down

re: down up

# using make dev gives Vite hotreload and wasm prebuilt
dev:
	docker compose -f docker-compose.dev.yml up --build -d
	$(MAKE) migrate
	# Load a pre-verified test user (test@test.com / Test1234!) so the app is
	# usable right away, without the register + email-verification flow.
	$(MAKE) seed

dev-down:
	docker compose -f docker-compose.dev.yml down

# this do not erase db or wasm
dev-re:
	docker compose -f docker-compose.dev.yml up --build -d
	$(MAKE) migrate
	# Same pre-verified test user as `dev` (see the seed target below).
	$(MAKE) seed

# total clean : containers, volumes (db and wasm)
dev-fclean:
	docker compose -f docker-compose.dev.yml down -v
	docker compose -f docker-compose.dev.yml up --build -d
	$(MAKE) migrate
	# DB volume was wiped above, so re-seed the test user (see the seed target below).
	$(MAKE) seed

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

.PHONY: prisma-generate seed migrate migrate-dev db-shell db-reset check-db all up down re dev dev-down dev-re dev-fclean status logs build clean fclean shell-%
