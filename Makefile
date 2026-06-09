# Start the project with optimisations (prod) on single command
# make

# Start the project without the full optis and with hot reload (need wasm prebuilt)
# make dev

# shutdown
# make down
# make dev-down

# clean rebuild from scratch
# make re
# make dev-re

TERM = terminator

BENCH_MAX_DEPTH   ?= 12
BENCH_PERFT_DEPTH ?= 5
QSEARCH_DEPTH     ?= 4
FLAMEGRAPH_DEPTH  ?= 7
FLAMEGRAPH_SECS   ?= 20
BROWSER           ?= xdg-open

all: up

up:
	docker compose up --build -d

down:
	docker compose down

re: down up

# using make dev gives Vite hotreload
dev:
	docker compose -f docker-compose.dev.yml up --build -d

dev-down:
	docker compose -f docker-compose.dev.yml down

dev-re:
	docker compose -f docker-compose.dev.yml down -v
	docker compose -f docker-compose.dev.yml up --build -d

status:
	docker compose ps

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

test-minimax:
	@echo '{"goog:chromeOptions":{"args":["--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--no-zygote","--disable-features=ParcelBasedSharedMemory"]}}' \
		> chess-bot/webdriver.json
	cd chess-bot && wasm-pack test --headless --chrome; \
		rm -f webdriver.json

bench-minimax:
	cd chess-bot && \
		BENCH_MAX_DEPTH=$(BENCH_MAX_DEPTH) \
		BENCH_PERFT_DEPTH=$(BENCH_PERFT_DEPTH) \
		QSEARCH_DEPTH=$(QSEARCH_DEPTH) \
		cargo test bench_ --profile bench-native --target x86_64-unknown-linux-gnu -- --nocapture --test-threads=1

bench-save:
	mkdir -p chess-bot/bench-results
	$(MAKE) bench-minimax 2>&1 | tee chess-bot/bench-results/$(shell date +%Y%m%d_%H%M%S).txt

flamegraph-gen:
	cd chess-bot && \
		FLAMEGRAPH_DEPTH=$(FLAMEGRAPH_DEPTH) \
		FLAMEGRAPH_SECS=$(FLAMEGRAPH_SECS) \
		cargo run --profile bench-native --target x86_64-unknown-linux-gnu --bin flamegraph-bench

flamegraph: flamegraph-gen
	@$(BROWSER) $(CURDIR)/chess-bot/flamegraph.svg

baseline: bench-save flamegraph-gen
	cp chess-bot/flamegraph.svg chess-bot/flamegraph-before.svg
	@echo "Baseline saved: bench-results/ + flamegraph-before.svg"

.PHONY: all up down re dev dev-down dev-re status logs build clean shell-% test-minimax bench-minimax bench-save baseline flamegraph-gen flamegraph
