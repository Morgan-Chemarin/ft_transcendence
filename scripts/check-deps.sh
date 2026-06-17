#!/usr/bin/env bash
# Checks that local dependencies (npm backend/frontend, cargo chess-wasm)
# are up to date and installs them if needed. Runs before `make up` / `make dev`.
# Best-effort on the Node version (nvm isn't installed everywhere): warns
# instead of ever blocking `make up` for that.
set -Eeuo pipefail
trap 'echo "!! check-depts.sh failed (exit $?) at line $LINENO: $BASH_COMMAND" >&2' ERR

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# --- Node version (best effort) ---
if [ -f .nvmrc ]; then
  REQUIRED_NODE="$(cat .nvmrc)"
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [ -s "$NVM_DIR/nvm.sh" ]; then
    # shellcheck disable=SC1091
    
# we delete this once fixed
    set +eu 
    . "$NVM_DIR/nvm.sh"
    set -eu
    # -----------------------------------------------------------------
    
    echo "==> nvm detected, checking Node $REQUIRED_NODE..."
    if nvm install "$REQUIRED_NODE" >/dev/null 2>&1 && nvm use "$REQUIRED_NODE" >/dev/null 2>&1; then
      echo "==> Node $(node -v) active."
    else
      echo "!! Could not install/activate Node $REQUIRED_NODE via nvm, continuing with $(node -v 2>/dev/null || echo 'no node')."
    fi
  elif command -v node >/dev/null 2>&1; then
    CURRENT_NODE="$(node -v | tr -d 'v')"
    case "$CURRENT_NODE" in
      "$REQUIRED_NODE"*) ;;
      *)
        echo "!! Node $CURRENT_NODE installed, $REQUIRED_NODE expected (.nvmrc)."
        echo "   nvm isn't detected on this machine. No sudo needed to install it:"
        echo "   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash"
        echo "   (npm install -g nvm does NOT work: nvm is not an npm package, it's a shell script)"
        ;;
    esac
  else
    echo "!! node not found on this machine, cannot check local npm deps."
  fi
fi

# --- npm deps: backend & frontend ---
check_npm_deps() {
  local dir="$1"
  local lock="$dir/package-lock.json"
  local marker="$dir/node_modules/.deps-checksum"

  [ -f "$lock" ] || return 0
  command -v npm >/dev/null 2>&1 || { echo "!! npm not found, skipping deps check for $dir."; return 0; }

  local hash
  hash="$(cksum "$lock" | awk '{print $1$2}')"

  if [ ! -d "$dir/node_modules" ] || [ "$(cat "$marker" 2>/dev/null || true)" != "$hash" ]; then
    echo "==> $dir: npm deps outdated or missing, running npm install..."
    (cd "$dir" && npm install)
    echo "$hash" > "$marker"
  else
    echo "==> $dir: npm deps up to date."
  fi
}

check_npm_deps backend
check_npm_deps frontend

# --- cargo deps: chess-bot (optional, the actual WASM build happens in Docker) ---
if [ -f chess-bot/Cargo.toml ]; then
  if command -v cargo >/dev/null 2>&1; then
    marker="chess-bot/target/.deps-checksum"
    hash="$(cksum chess-bot/Cargo.lock 2>/dev/null | awk '{print $1$2}')"
    mkdir -p chess-bot/target

    if [ "$(cat "$marker" 2>/dev/null || true)" != "$hash" ]; then
      echo "==> chess-bot: cargo deps outdated, running cargo fetch..."
      (cd chess-bot && cargo fetch)
      echo "$hash" > "$marker"
    else
      echo "==> chess-bot: cargo deps up to date."
    fi
  else
    echo "==> cargo not found. Installing Rust via rustup..."
    
    curl https://sh.rustup.rs -sSf | sh -s -- -y
    
    source "$HOME/.cargo/env"

    if command -v cargo >/dev/null 2>&1; then
      echo "==> Rust installed successfully! Checking dependencies..."
      marker="chess-bot/target/.deps-checksum"
      hash="$(cksum chess-bot/Cargo.lock 2>/dev/null | awk '{print $1$2}')"
      mkdir -p chess-bot/target

      if [ "$(cat "$marker" 2>/dev/null || true)" != "$hash" ]; then
        echo "==> chess-bot: cargo deps outdated, running cargo fetch..."
        (cd chess-bot && cargo fetch)
        echo "$hash" > "$marker"
      else
        echo "==> chess-bot: cargo deps up to date."
      fi
    else
      echo "==> Error: Rust installation failed."
      exit 1
    fi
  fi
fi

echo "==> Local dependencies checked."