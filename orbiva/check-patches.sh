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
check "tenant-code-guard"   packages/twenty-server/src/engine/core-modules/logic-function/logic-function-executor/logic-function-executor.service.ts   "assertCodeIsNotTenantAuthored({"
check "tenant-code-guard-util"   packages/twenty-server/src/engine/core-modules/orbiva/utils/assert-code-is-not-tenant-authored.util.ts   "export const assertCodeIsNotTenantAuthored"
check "admin-module-registered"   packages/twenty-server/src/engine/core-modules/core-engine.module.ts   "OrbivaAdminModule,"
check "admin-secret-config"   packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts   "ORBIVA_ADMIN_SECRET: string;"
check "demo-data-prefill-config"   packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts   "IS_WORKSPACE_DEMO_DATA_PREFILL_ENABLED = true;"
check "demo-data-prefill-optional"   packages/twenty-server/src/engine/core-modules/workspace/services/workspace.service.ts   "this.twentyConfigService.get('IS_WORKSPACE_DEMO_DATA_PREFILL_ENABLED')"
# The flag only matters while activation still prefills through this method.
check "demo-data-prefill-still-wired"   packages/twenty-server/src/engine/core-modules/workspace/services/workspace.service.ts   "await this.prefillCreatedWorkspaceRecords({"
check "support-user-config"   packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts   "ORBIVA_SUPPORT_USER_EMAIL: string;"
check "product-brand-config"   packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts   "ORBIVA_PRODUCT_NAME = '"
check "product-brand-urls-config"   packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts   "ORBIVA_SUPPORT_URL: string;"
check "html-brand-applied"   packages/twenty-server/src/engine/core-modules/frontend/frontend.service.ts   "await this.orbivaHtmlBrandService.apply("
check "html-brand-module"   packages/twenty-server/src/engine/core-modules/frontend/frontend.module.ts   "OrbivaBrandingModule,"
if [ "$(grep -c "ENV THREADS_WORKER_INIT_TIMEOUT=120000" packages/twenty-docker/twenty/Dockerfile)" != "2" ]; then
  echo "MISSING PATCH: build-worker-timeout (Dockerfile must set it in both build stages)"; fail=1
fi
# Absence check: the Code step must not come back into the workflow action picker.
if grep -qE "^\s*CODE_ACTION," packages/twenty-front/src/modules/workflow/workflow-steps/workflow-actions/constants/CoreActions.ts; then
  echo "MISSING PATCH: workflow-code-step-hidden (CoreActions.ts lists CODE_ACTION again)"; fail=1
fi
exit $fail
