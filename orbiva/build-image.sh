#!/usr/bin/env bash
# Builds the orbiva-core image from this fork. Usage: bash orbiva/build-image.sh <tag>
set -euo pipefail
cd "$(dirname "$0")/.."
TAG="${1:?usage: bash orbiva/build-image.sh <upstream-version>-orbiva.<n>   e.g. 2.63.0-orbiva.2}"

# APP_VERSION must be the plain upstream version of the checked-out source: a semver
# pre-release suffix would sort below it and break upgrade and app (engines.twenty) checks.
UPSTREAM_VERSION="$(git describe --tags --match 'twenty/v*' --abbrev=0 | sed 's#^twenty/v##')"
case "$TAG" in
  "${UPSTREAM_VERSION}-orbiva."*) ;;
  *) echo "tag '$TAG' does not match the source version (expected ${UPSTREAM_VERSION}-orbiva.<n>)"; exit 1 ;;
esac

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
