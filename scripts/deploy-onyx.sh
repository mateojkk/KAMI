#!/usr/bin/env bash
# Deploy the Kami package and realm to the Gno.land Onyx testnet.
#
# Usage:
#   ./scripts/deploy-onyx.sh [key-name]
#
# The key must already exist in the gnokey keybase and own ADDR below.
# gnokey prompts for the key password; this script never reads or stores it.
set -euo pipefail

ADDR="g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e"
CHAIN_ID="onyx-1"
REMOTE="https://rpc.onyx.testnets.gno.land:443"
GNOWEB="https://onyx.testnets.gno.land"
KEY_NAME="${1:-kami}"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PKG_PATH="gno.land/p/$ADDR/kami"
REALM_PATH="gno.land/r/$ADDR/kami"
PKG_DIR="$REPO_ROOT/gno/p/$ADDR/kami"
REALM_DIR="$REPO_ROOT/gno/r/$ADDR/kami"

if ! command -v gnokey >/dev/null 2>&1; then
  export PATH="$HOME/.gno/bin:$PATH"
fi
command -v gnokey >/dev/null 2>&1 || { echo "gnokey not found; install the Gno toolchain first." >&2; exit 1; }

gnokey list | grep -q "$KEY_NAME" || {
  echo "Key '$KEY_NAME' is not in the gnokey keybase." >&2
  echo "Import it with: gnokey add --recover $KEY_NAME" >&2
  exit 1
}

balance="$(gnokey query "bank/balances/$ADDR" -remote "$REMOTE" | sed -n 's/^data: //p')"
if [ -z "$balance" ] || [ "$balance" = '""' ]; then
  echo "Address $ADDR has no funds. Use https://faucet.gno.land first." >&2
  exit 1
fi
echo "Deployer: $ADDR ($balance)"

package_status() {
  gnokey query vm/qpkgmeta_json -data "$1" -remote "$REMOTE" 2>/dev/null \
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
  local path="$1" dir="$2" gas="$3"
  echo "Deploying $path"
  gnokey maketx addpkg \
    -pkgpath "$path" \
    -pkgdir "$dir" \
    -gas-fee 10000ugnot \
    -gas-wanted "$gas" \
    -chainid "$CHAIN_ID" \
    -remote "$REMOTE" \
    "$KEY_NAME"
  wait_for_live "$path"
}

deploy "$PKG_PATH" "$PKG_DIR" 10000000
deploy "$REALM_PATH" "$REALM_DIR" 20000000

echo
echo "Kami is deployed:"
echo "  package: $PKG_PATH"
echo "  realm:   $REALM_PATH"
echo "  gallery: $GNOWEB/r/$ADDR/kami"
