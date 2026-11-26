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
# The constant only matters while the sign-up service still enforces the limit through it.
# If upstream renames it or moves the check, this fails and the patch must be re-done.
check "workspace-limit-still-wired"   packages/twenty-server/src/engine/core-modules/auth/services/sign-in-up.service.ts   "workspaceCount < MAX_WORKSPACES_WITHOUT_ENTERPRISE_KEY"
exit $fail
