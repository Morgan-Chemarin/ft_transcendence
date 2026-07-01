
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

.PHONY: prisma-generate migrate migrate-dev db-shell db-reset check-db all up down re dev dev-down dev-re dev-fclean status logs build clean fclean shell-%
