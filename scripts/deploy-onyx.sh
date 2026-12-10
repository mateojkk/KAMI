#!/usr/bin/env bash
# Deploy the Seedbeat package and realm to the Gno.land Onyx testnet.
#
# Usage:
#   ./scripts/deploy-onyx.sh [key-name]
#
# Optional environment:
#   GNOKEY_HOME=/path/to/keybase       default: gnokey's own default
#   GNOKEY_PASSWORD_FILE=/path/to/pw   pipe the key password from this file
#
# Without GNOKEY_PASSWORD_FILE, gnokey prompts for the password interactively.
set -euo pipefail

ADDR="g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e"
CHAIN_ID="onyx-1"
REMOTE="https://rpc.onyx.testnets.gno.land:443"
GNOWEB="https://onyx.testnets.gno.land"
KEY_NAME="${1:-kami}"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PKG_PATH="gno.land/p/$ADDR/seedbeat"
REALM_PATH="gno.land/r/$ADDR/seedbeat"
PKG_DIR="$REPO_ROOT/gno/p/$ADDR/seedbeat"
REALM_DIR="$REPO_ROOT/gno/r/$ADDR/seedbeat"

if ! command -v gnokey >/dev/null 2>&1; then
  export PATH="$HOME/.gno/bin:$PATH"
fi
command -v gnokey >/dev/null 2>&1 || { echo "gnokey not found; install the Gno toolchain first." >&2; exit 1; }

HOME_ARGS=()
if [ -n "${GNOKEY_HOME:-}" ]; then
  HOME_ARGS=(-home "$GNOKEY_HOME")
fi

# Read-only query.
gquery() {
  gnokey query "$@" "${HOME_ARGS[@]}" -remote "$REMOTE"
}

# Transaction: pipe the password once when a password file is provided.
gtransact() {
  if [ -n "${GNOKEY_PASSWORD_FILE:-}" ]; then
    # shellcheck disable=SC2002
    cat "$GNOKEY_PASSWORD_FILE" | gnokey "$@" "${HOME_ARGS[@]}" -insecure-password-stdin
  else
    gnokey "$@" "${HOME_ARGS[@]}"
  fi
}

gnokey list "${HOME_ARGS[@]}" | grep -q "$KEY_NAME" || {
  echo "Key '$KEY_NAME' is not in the gnokey keybase." >&2
  if [ -n "${GNOKEY_HOME:-}" ]; then
    echo "Looked in GNOKEY_HOME=$GNOKEY_HOME" >&2
  fi
  echo "Import it with: gnokey add --recover $KEY_NAME" >&2
  exit 1
}

balance="$(gquery "bank/balances/$ADDR" | sed -n 's/^data: //p')"
if [ -z "$balance" ] || [ "$balance" = '""' ]; then
  echo "Address $ADDR has no funds. Use https://faucet.gno.land first." >&2
  exit 1
fi
echo "Deployer: $ADDR ($balance)"

package_status() {
  gquery vm/qpkgmeta_json -data "$1" 2>/dev/null \
    | sed -n 's/^data: //p' \
    | sed -n 's/.*"status":"\([^"]*\)".*/\1/p'
}

wait_for_live() {
  local path="$1" deadline=$((SECONDS + 600)) status
  while [ "$SECONDS" -lt "$deadline" ]; do
    status="$(package_status "$path")"
    case "$status" in
      live)
        echo "  $path is live."
        return 0
        ;;
      absent|inert|"")
        printf '  %s status: %s; waiting for package approval...\n' "$path" "${status:-unknown}"
        ;;
      *)
        printf '  %s status: %s; waiting...\n' "$path" "$status"
        ;;
    esac
    sleep 5
  done
  echo "Timed out waiting for $path. Check https://gpas.latest.testnets.gno.land" >&2
  return 1
}

deploy() {
  local path="$1" dir="$2" gas="$3" fee
  fee=$((gas / 1000)) # block gas price is 1ugnot per 1000 gas
  echo "Deploying $path"
  gtransact maketx addpkg \
    -pkgpath "$path" \
    -pkgdir "$dir" \
    -gas-fee "${fee}ugnot" \
    -gas-wanted "$gas" \
    -chainid "$CHAIN_ID" \
    -remote "$REMOTE" \
    "$KEY_NAME"
  wait_for_live "$path"
}

deploy "$PKG_PATH" "$PKG_DIR" 30000000
deploy "$REALM_PATH" "$REALM_DIR" 60000000

echo
echo "Seedbeat is deployed:"
echo "  package: $PKG_PATH"
echo "  realm:   $REALM_PATH"
echo "  gallery: $GNOWEB/r/$ADDR/seedbeat"
