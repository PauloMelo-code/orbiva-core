#!/usr/bin/env bash
# Builds the orbiva-core image from this fork. Usage: bash orbiva/build-image.sh [tag]
set -euo pipefail
cd "$(dirname "$0")/.."
TAG="${1:-2.63.0-orbiva.1}"
# APP_VERSION stays the plain upstream version: a semver pre-release suffix would sort
# below 2.63.0 and break upgrade and app-compatibility (engines.twenty) checks.
UPSTREAM_VERSION="${TAG%%-*}"

bash orbiva/check-patches.sh

build() { # build <target> [extra docker args...]
  local target="$1"; shift
  docker build --target "$target"     -f packages/twenty-docker/twenty/Dockerfile     --build-arg APP_VERSION="v${UPSTREAM_VERSION}" "$@" .
}

# The server and front stages are built one at a time. Built together on a small machine
# (2 vCPUs), the lingui worker threads miss their 10s start-up deadline and the build fails.
build twenty-server-build
build twenty-front-build
build twenty --tag "orbiva-core:${TAG}"

echo "built orbiva-core:${TAG}"
