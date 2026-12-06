# orbiva-core

Fork of [Twenty](https://github.com/twentyhq/twenty) used as the core of Orbiva.
Licensed under the same terms as upstream (AGPLv3, see `LICENSE`).

- Upstream base: tag `twenty/v2.63.0`
- Branch: `orbiva/main`
- Policy: stay as close to upstream as possible. Product code lives outside this repository
  (Twenty Apps and external services that use the published API).

## Changes to upstream code

| # | Change | File |
|---|---|---|
| 1 | Removed the self-hosted limit of 5 workspaces (authorized by Twenty; see ADR 002 in the Orbiva repository) | `packages/twenty-server/src/engine/core-modules/auth/constants/max-workspaces-without-organization-key.constant.ts` |
| 2 | Code authored inside a workspace (its "custom application": workflow Code steps, functions created through the API or the AI tool editor) is refused by the logic-function executor. Orbiva runs functions unsandboxed on a server shared by all clients, so only operator-deployed applications may run | `packages/twenty-server/src/engine/core-modules/logic-function/logic-function-executor/logic-function-executor.service.ts` (one call) + new `packages/twenty-server/src/engine/core-modules/orbiva/` |
| 3 | The workflow "Code" step is no longer offered in the action picker | `packages/twenty-front/src/modules/workflow/workflow-steps/workflow-actions/constants/CoreActions.ts` |
| 4 | Build only: `THREADS_WORKER_INIT_TIMEOUT=120000` in the two build stages, so the lingui step does not time out on small machines. Not present in the final image | `packages/twenty-docker/twenty/Dockerfile` |
| 5 | Agency admin API (`orbiva-admin/*`, shared-secret guard) registered in the core engine, and its `ORBIVA_ADMIN_SECRET` variable. The module itself lives in `packages/twenty-server/src/engine/core-modules/orbiva/admin/` | `packages/twenty-server/src/engine/core-modules/core-engine.module.ts` (one import + one entry), `packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts` |
| 6 | New workspaces get demo data only while `IS_WORKSPACE_DEMO_DATA_PREFILL_ENABLED` is true (default `true`, as upstream; Orbiva sets `false`) | `packages/twenty-server/src/engine/core-modules/workspace/services/workspace.service.ts` (one call wrapped in a condition), `packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts` |
| 7 | `ORBIVA_SUPPORT_USER_EMAIL` variable: the agency support user added as Admin to each workspace created through the admin API; `ORBIVA_DEFAULT_USER_LOCALE` (default `pt-BR`): locale of the users that API creates | `packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts` |
| 8 | Product brand variables, env only: `ORBIVA_PRODUCT_NAME` (the single place the product name is set), `ORBIVA_PRODUCT_DESCRIPTION`, `ORBIVA_SOURCE_CODE_URL`, `ORBIVA_DOCS_URL`, `ORBIVA_TERMS_URL`, `ORBIVA_PRIVACY_URL`, `ORBIVA_SUPPORT_URL`. Read through `packages/twenty-server/src/engine/core-modules/orbiva/branding/` | `packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts` |
| 9 | The served `index.html` gets the product name in its title and social metadata, loses the social images hosted by twentyhq, and carries a `#orbiva-brand` JSON block plus, for a workspace with an accent colour, a `#orbiva-workspace-accent` style | `packages/twenty-server/src/engine/core-modules/frontend/frontend.service.ts` (one call wrapping `renderFrontendHtml` + one injected service), `packages/twenty-server/src/engine/core-modules/frontend/frontend.module.ts` (one import) |
| 10 | "Twenty" in compiled translations is replaced at runtime by the product name (server and e-mails from `ORBIVA_PRODUCT_NAME`, front from `#orbiva-brand`), except the messages in `ORBIVA_KEEP_TWENTY_MESSAGE_IDS` and text inside URLs. New `twenty-shared/orbiva` entry point | `packages/twenty-shared/src/i18n/create-i18n-instance-factory.ts` (one call), `packages/twenty-server/src/engine/core-modules/i18n/i18n.service.ts` (two calls), `packages/twenty-front/src/utils/i18n/dynamicActivate.ts` (one call), `packages/twenty-front/src/utils/title-utils.ts` (default title), `packages/twenty-shared/package.json` and `project.json` (generated `./orbiva` export) |
| 11 | Transactional e-mails: sender name and reply-to per workspace (`orbiva.branding`), no "(via Twenty)", logo served by this server, footer with the product name and source code link instead of Twenty's address and links, no "What is Twenty" block in the invitation | the 8 services that build `from` (one call each), `packages/twenty-emails/src/components/BaseEmail.tsx`, `Logo.tsx`, `constants/DefaultWorkspaceLogo.ts`, `emails/send-invite-link.email.tsx`. `billing-reminder.service.ts` is Enterprise code and is not changed |
| 12 | Remaining visible brand: TOTP issuer, MCP server name and OpenAPI title use the product name; settings get a "Source code" item (when `ORBIVA_SOURCE_CODE_URL` is set), lose "Community", hide "Documentation" without `ORBIVA_DOCS_URL`; login footer and documentation links point only to configured URLs; local default workspace logo | `two-factor-authentication.service.ts`, `mcp-server-info.const.ts`, `base-schema.util.ts`, `useSettingsNavigationItems.tsx`, `FooterNote.tsx`, `getDocumentationUrl.ts`, front `DefaultWorkspaceLogo.ts` |
| 13 | Product name as the system author in the timeline, in the 503 page text and as the default name of a new sidebar link (pointing to the app itself instead of twenty.com). The served `index.html` links a branded web manifest (`GET /orbiva-brand/manifest.webmanifest`, built from the front's `manifest.json`) | `getTimelineActivityAuthorFullName.ts` (one call), `useNavigationMenuItemAddOptions.tsx` (two values), `frontend.service.ts` (one call) |
| 14 | `openUrlInNewTab` does nothing for an empty URL, so documentation links without `ORBIVA_DOCS_URL` do not open a blank tab | `packages/twenty-front/src/utils/openUrlInNewTab.ts` (one guard) |
| 15 | Product visual identity. Icons from the Orbiva brand kit live in `packages/twenty-front/public/images/orbiva/` and are used for the default workspace logo (front and e-mails, rows 11 and 12), the e-mail logo, the sign-in logo when the workspace has none, the push and test notification icon, the favicon and apple-touch icon of the served `index.html` and the icons of the branded web manifest (both in `orbiva/branding`). E-mail buttons use Violeta `#5B3DF0`. The logo asset of the onboarding and app-connection screens is replaced in place. A workspace without its own accent colour gets Violeta through `#orbiva-workspace-accent` (our code only) | `packages/twenty-front/src/modules/auth/components/Logo.tsx` (one value), `packages/twenty-front/public/service-worker.js` (one value), `packages/twenty-front/src/modules/settings/experience/hooks/useSendBrowserTestNotification.tsx` (one value), `packages/twenty-emails/src/common-style.ts` (one value), `packages/twenty-front/public/images/integrations/twenty-logo.svg` (file content) |
| 16 | Deal rules engine on `opportunity`, refused before saving for every write origin (GraphQL, REST and batch, workflows, apps, MCP/AI tools, CSV import, bulk edit, kanban). A rule is REQUIRE (when `after[whenField]` is in `whenValues`, every listed field passes `filled`, `positive`, `notFuture` or `activeRecord`; the pseudo-field `@futureTask` passes when the deal has a non-deleted task linked through `taskTarget.targetOpportunityId`, status not `DONE`, due later than now, read in one query per hook call and never passed by a record being created), FREEZE (when `before[whenField]` is in `whenValues`, the listed fields, `@stages` = `stage` and any SELECT ending in `Stage`, cannot change), TRANSITION (when `before[whenField]` is in `whenValues` and changes, the new value must be in `allowedValues`; `@new` in `whenValues` also checks the value a created record sends, a create that does not send the field keeps the field default unchecked; on a SELECT both lists must be options) or BLOCK_DELETE (a record whose `whenField` is in `whenValues` cannot be soft-deleted or destroyed: hooks on `deleteOne`, `deleteMany`, `destroyOne`, `destroyMany`; restore and merge are not hooked, so a merge that removes a won deal is not refused). Any rule may list `exceptRoles` (role labels, trimmed, case-insensitive): it does not bind a signed-in user holding one of them or an API key with that role (read from the `userWorkspaceRoleMap`, `apiKeyRoleMap` and `flatRoleMaps` workspace caches, only when a rule has exemptions); application and system contexts are never exempt; the labels must exist when the record is saved, not when it is evaluated. Built-in T04 (won/lost frozen), T01 (lost needs an active lost reason), T20 (won needs sale date not after today in America/Sao_Paulo, closed amount > 0, payment method, lead source), T21 (a won deal cannot be deleted); defaults exempt nobody; each workspace overrides, turns off or adds rules through the `dealRule` records of the `orbiva-base` app (read once per write; malformed records are skipped with a warning, and refused when saved by hooks on `dealRule`). Pre-query hooks of the AGPL hook mechanism (no Enterprise validation rules) in `packages/twenty-server/src/engine/core-modules/orbiva/deal-rules/`; no-op in a workspace without the `dealStatus` field. Messages are Portuguese source text sent as-is, not catalog entries | `packages/twenty-server/src/engine/core-modules/core-engine.module.ts` (one import + one entry) |

Every change must also be listed in `orbiva/check-patches.sh`, which fails when one is missing
(for example after an upstream merge):

```bash
bash orbiva/check-patches.sh
```

## Running server unit specs

No local Node 26 toolchain is needed; specs run in Docker against the working tree:

```bash
bash orbiva/test.sh --build                                             # once, and after dependency changes
bash orbiva/test.sh packages/twenty-server/src/engine/core-modules/orbiva
```

## Building the image

```bash
bash orbiva/build-image.sh 2.63.0-orbiva.1
```

The tag is required and must start with the upstream version of the checked-out source.
Bump the `orbiva.N` suffix on every change to this fork; never rebuild over a tag in use.
