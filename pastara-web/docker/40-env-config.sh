#!/bin/sh
set -eu

# Generate runtime env-config.js from container environment variables (Dokploy / Docker)
# so VITE_API_MODE and VITE_API_BASE_URL work without requiring Docker build-args.
OUT_FILE="/usr/share/nginx/html/env-config.js"

escape_js() {
    printf '%s' "$1" | tr -d '\r\n' | sed 's/\\/\\\\/g; s/"/\\"/g'
}

MODE_VAL="$(escape_js "${VITE_API_MODE:-}")"
BASE_URL_VAL="$(escape_js "${VITE_API_BASE_URL:-}")"
SHOW_DEMO_VAL="$(escape_js "${VITE_SHOW_DEMO_ACCOUNTS:-}")"

{
    printf 'window.__PASTARA_ENV__ = {\n'
    if [ -n "$MODE_VAL" ]; then
        printf '  VITE_API_MODE: "%s",\n' "$MODE_VAL"
    fi
    if [ -n "$BASE_URL_VAL" ]; then
        printf '  VITE_API_BASE_URL: "%s",\n' "$BASE_URL_VAL"
    fi
    if [ -n "$SHOW_DEMO_VAL" ]; then
        printf '  VITE_SHOW_DEMO_ACCOUNTS: "%s",\n' "$SHOW_DEMO_VAL"
    fi
    printf '};\n'
} > "$OUT_FILE"
