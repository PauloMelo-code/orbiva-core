#!/usr/bin/env bash
# Builds the orbiva-core image from this fork. Usage: bash orbiva/build-image.sh [tag]
set -euo pipefail
cd "$(dirname "$0")/.."
TAG="${1:-2.63.0-orbiva.1}"
# APP_VERSION stays the plain upstream version: a semver pre-release suffix would sort
# below 2.63.0 and break upgrade and app-compatibility (engines.twenty) checks.
UPSTREAM_VERSION="${TAG%%-*}"

bash orbiva/check-patches.sh

docker build --target twenty \
  -f packages/twenty-docker/twenty/Dockerfile \
  --build-arg APP_VERSION="v${UPSTREAM_VERSION}" \
  --tag "orbiva-core:${TAG}" .

echo "built orbiva-core:${TAG}"
