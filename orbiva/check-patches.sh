#!/usr/bin/env bash
# Fails when an Orbiva change to upstream code is missing (e.g. lost in an upstream merge).
set -euo pipefail
cd "$(dirname "$0")/.."
fail=0
check() { # check <name> <file> <fixed-string>
  grep -qF "$3" "$2" || { echo "MISSING PATCH: $1 ($2)"; fail=1; }
}
check "workspace-limit" \
  packages/twenty-server/src/engine/core-modules/auth/constants/max-workspaces-without-organization-key.constant.ts \
  "MAX_WORKSPACES_WITHOUT_ENTERPRISE_KEY = Number.MAX_SAFE_INTEGER"
exit $fail
