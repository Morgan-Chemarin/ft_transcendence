TERM   = terminator
BROWSER ?= xdg-open

# ── App ──────────────────────────────────────────────────────────────────────

all: up

up:
	docker compose up --build -d

down:
	docker compose down

re: down up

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

# ── Chess bot ─────────────────────────────────────────────────────────────────
#
# Variables (override on the command line):
#   BENCH_MAX_DEPTH    max search depth for benchmarks        (default: 12)
#   BENCH_PERFT_DEPTH  max depth for perft node-count test    (default: 5)
#   QSEARCH_DEPTH      quiescence search depth limit          (default: 4)
#   FLAMEGRAPH_DEPTH   search depth used while profiling      (default: 7)
#   FLAMEGRAPH_SECS    profiling duration in seconds          (default: 20)
#
# Optimization workflow:
#   1. make baseline       — before any change: saves bench + flamegraph as reference
#   2. implement the change
#   3. make bench-save     — run bench and save the result
#   4. make bench-compare  — compare latest result against the baseline
#
# bench-compare threshold (default ±5%, override with GAIN_PCT / REGR_PCT):
#   GAIN_PCT=10 REGR_PCT=3 make bench-compare

BENCH_MAX_DEPTH   ?= 12
BENCH_PERFT_DEPTH ?= 5
QSEARCH_DEPTH     ?= 4
FLAMEGRAPH_DEPTH  ?= 7
FLAMEGRAPH_SECS   ?= 20

# Run bot tests (wasm-pack, headless Chrome).
test-minimax:
	@echo '{"goog:chromeOptions":{"args":["--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--no-zygote","--disable-features=ParcelBasedSharedMemory"]}}' \
		> chess-bot/webdriver.json
	cd chess-bot && wasm-pack test --headless --chrome; \
		rm -f webdriver.json

# Run benchmarks, output to terminal.
bench:
	cd chess-bot && \
		BENCH_MAX_DEPTH=$(BENCH_MAX_DEPTH) \
		BENCH_PERFT_DEPTH=$(BENCH_PERFT_DEPTH) \
		QSEARCH_DEPTH=$(QSEARCH_DEPTH) \
		cargo test bench_ --profile bench-native --target x86_64-unknown-linux-gnu -- --nocapture --test-threads=1

# Run benchmarks and save the result to chess-bot/bench-results/<timestamp>.txt.
bench-save:
	mkdir -p chess-bot/bench-results
	$(MAKE) bench 2>&1 | tee chess-bot/bench-results/$$(date +%Y%m%d_%H%M%S).txt

# Generate flamegraph SVG (chess-bot/flamegraph.svg) and open it in the browser.
flamegraph: flamegraph-gen
	@$(BROWSER) $(CURDIR)/chess-bot/flamegraph.svg

# Save baseline before an optimization: clears chess-bot/baseline/, then saves
# bench results and flamegraph there as the reference for bench-compare.
# bench-results/ (timestamped history) is left untouched.
baseline: bench-save flamegraph-gen
	rm -rf chess-bot/baseline
	mkdir -p chess-bot/baseline
	cp "$$(ls -t chess-bot/bench-results/[0-9]*.txt | head -1)" chess-bot/baseline/bench.txt
	cp chess-bot/flamegraph.svg chess-bot/baseline/flamegraph.svg
	@echo "Baseline saved: chess-bot/baseline/ (bench.txt + flamegraph.svg)"

# Compare the latest bench result against the baseline.
bench-compare:
	@bash chess-bot/scripts/bench_compare.sh \
		chess-bot/baseline/bench.txt \
		"$$(ls -t chess-bot/bench-results/[0-9]*.txt | head -1)"

flamegraph-gen:
	cd chess-bot && \
		FLAMEGRAPH_DEPTH=$(FLAMEGRAPH_DEPTH) \
		FLAMEGRAPH_SECS=$(FLAMEGRAPH_SECS) \
		cargo run --profile bench-native --target x86_64-unknown-linux-gnu --bin flamegraph-bench

.PHONY: all up down re dev dev-down dev-re status logs build clean fclean shell-% \
        test-minimax bench bench-save bench-compare baseline flamegraph flamegraph-gen
