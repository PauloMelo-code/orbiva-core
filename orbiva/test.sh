#!/usr/bin/env bash
# Runs twenty-server unit specs inside Docker against the working tree.
# Usage: bash orbiva/test.sh --build                 (re)build the test image
#        bash orbiva/test.sh <spec path>...           paths relative to the repo root
set -euo pipefail
cd "$(dirname "$0")/.."
DOCKERFILE=packages/twenty-docker/twenty/Dockerfile

if [[ "${1:-}" == "--build" ]]; then
  docker build --target server-deps -f "$DOCKERFILE" --tag orbiva-core-dev:server-deps .
  docker build -f orbiva/test.Dockerfile --tag orbiva-core-dev:test .
  exit 0
fi

[[ $# -gt 0 ]] || { echo "usage: bash orbiva/test.sh --build | <spec path>..."; exit 1; }

# The working tree's server sources are mounted over the image's copy, so edits need no rebuild.
SRC="$(pwd -W 2>/dev/null || pwd)/packages/twenty-server/src"
MSYS_NO_PATHCONV=1 docker run --rm \
  -v "${SRC}:/app/packages/twenty-server/src" \
  -w /app/packages/twenty-server orbiva-core-dev:test \
  npx jest --config ./jest.config.mjs "${@/#//app/}"
