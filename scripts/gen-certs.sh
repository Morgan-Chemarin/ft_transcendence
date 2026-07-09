#!/usr/bin/env bash
# Generates a self-signed TLS certificate for nginx (prod stack).
# The subject requires HTTPS everywhere (and wss instead of ws); nginx terminates
# TLS at the single entry point. Certs live in nginx/certs/ and are gitignored.
# Idempotent: skips generation if a cert already exists.
set -euo pipefail

CERT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/nginx/certs"
CERT="$CERT_DIR/cert.pem"
KEY="$CERT_DIR/key.pem"

if [ -f "$CERT" ] && [ -f "$KEY" ]; then
  echo "[gen-certs] cert already present in $CERT_DIR — skipping"
  exit 0
fi

mkdir -p "$CERT_DIR"
echo "[gen-certs] generating self-signed cert in $CERT_DIR"
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout "$KEY" -out "$CERT" \
  -subj "/C=FR/O=ft_transcendence/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"

echo "[gen-certs] done"
