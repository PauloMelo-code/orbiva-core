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
check "deal-rules-module-registered"   packages/twenty-server/src/engine/core-modules/core-engine.module.ts   "OrbivaDealRulesModule,"
check "team-module-registered"   packages/twenty-server/src/engine/core-modules/core-engine.module.ts   "OrbivaTeamModule,"
# The team endpoint assigns roles only through this upstream service.
check "team-role-assignment-still-wired"   packages/twenty-server/src/engine/permissions/role-assignment/role-assignment-write.service.ts   "public async assignRoleToWorkspaceMember({"
# The deal rules only hold while every record write still runs pre-query hooks before its SQL.
check "deal-rules-hooks-still-wired"   packages/twenty-server/src/engine/api/common/common-query-runners/common-base-query-runner.service.ts   "this.workspaceQueryHookService.executePreQueryHooks("
check "admin-secret-config"   packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts   "ORBIVA_ADMIN_SECRET: string;"
check "demo-data-prefill-config"   packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts   "IS_WORKSPACE_DEMO_DATA_PREFILL_ENABLED = true;"
check "demo-data-prefill-optional"   packages/twenty-server/src/engine/core-modules/workspace/services/workspace.service.ts   "this.twentyConfigService.get('IS_WORKSPACE_DEMO_DATA_PREFILL_ENABLED')"
# The flag only matters while activation still prefills through this method.
check "demo-data-prefill-still-wired"   packages/twenty-server/src/engine/core-modules/workspace/services/workspace.service.ts   "await this.prefillCreatedWorkspaceRecords({"
check "support-user-config"   packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts   "ORBIVA_SUPPORT_USER_EMAIL: string;"
check "default-user-locale-config"   packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts   "ORBIVA_DEFAULT_USER_LOCALE = 'pt-BR';"
check "product-brand-config"   packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts   "ORBIVA_PRODUCT_NAME = '"
check "product-brand-urls-config"   packages/twenty-server/src/engine/core-modules/twenty-config/config-variables.ts   "ORBIVA_SUPPORT_URL: string;"
check "html-brand-applied"   packages/twenty-server/src/engine/core-modules/frontend/frontend.service.ts   "await this.orbivaHtmlBrandService.apply("
check "html-brand-module"   packages/twenty-server/src/engine/core-modules/frontend/frontend.module.ts   "OrbivaBrandingModule,"
# Product name in compiled translations (server, e-mails, front).
check "shared-orbiva-export"   packages/twenty-shared/package.json   '"./orbiva": {'
check "shared-orbiva-outputs"   packages/twenty-shared/project.json   '"{projectRoot}/orbiva/dist",'
check "i18n-factory-rebrand"   packages/twenty-shared/src/i18n/create-i18n-instance-factory.ts   "i18n.load(locale, rebrandMessagesFromEnv(localeMessages));"
check "server-i18n-rebrand-en"   packages/twenty-server/src/engine/core-modules/i18n/i18n.service.ts   "i18n.load(SOURCE_LOCALE, rebrandMessagesFromEnv(enMessages));"
check "server-i18n-rebrand-locales"   packages/twenty-server/src/engine/core-modules/i18n/i18n.service.ts   "localeI18n.load(locale, rebrandMessagesFromEnv(messages));"
check "front-i18n-rebrand"   packages/twenty-front/src/utils/i18n/dynamicActivate.ts   "rebrandMessages(messages, getOrbivaBrand().productName)"
check "front-default-title"   packages/twenty-front/src/utils/title-utils.ts   "return getOrbivaBrand().productName;"
# Transactional e-mails.
check "email-logo-local"   packages/twenty-emails/src/components/Logo.tsx   '/images/orbiva/app-icon-192.png'
check "email-footer"   packages/twenty-emails/src/components/BaseEmail.tsx   "<OrbivaFooter i18n={i18nInstance} />"
if grep -qF "WhatIsTwenty" packages/twenty-emails/src/emails/send-invite-link.email.tsx; then
  echo "MISSING PATCH: email-invite-no-pitch (send-invite-link.email.tsx uses WhatIsTwenty again)"; fail=1
fi
check "email-default-workspace-logo"   packages/twenty-emails/src/constants/DefaultWorkspaceLogo.ts   "/images/orbiva/app-icon-192.png"
check "email-button-colour"   packages/twenty-emails/src/common-style.ts   "button: '#5B3DF0',"
for f in \
  packages/twenty-server/src/engine/core-modules/admin-panel/services/admin-panel-server-admin.service.ts \
  packages/twenty-server/src/engine/core-modules/approved-access-domain/services/approved-access-domain.service.ts \
  packages/twenty-server/src/engine/core-modules/auth/services/auth.service.ts \
  packages/twenty-server/src/engine/core-modules/auth/services/reset-password.service.ts \
  packages/twenty-server/src/engine/core-modules/email-verification/services/email-verification.service.ts \
  packages/twenty-server/src/engine/core-modules/two-factor-authentication/services/two-factor-authentication-email.service.ts \
  packages/twenty-server/src/engine/core-modules/workspace-invitation/services/workspace-invitation.service.ts \
  packages/twenty-server/src/engine/workspace-manager/workspace-cleaner/services/cleaner.workspace-service.ts; do
  check "email-from-branded" "$f" "await getOrbivaEmailFrom(this.twentyConfigService, {"
done
# Remaining visible brand in the server and the UI.
check "totp-issuer"   packages/twenty-server/src/engine/core-modules/two-factor-authentication/two-factor-authentication.service.ts   "buildOrbivaTotpIssuer(workspaceDisplayName)"
check "mcp-server-name"   packages/twenty-server/src/engine/api/mcp/constants/mcp-server-info.const.ts   'return `${getOrbivaProductName()} MCP Server`;'
check "open-api-title"   packages/twenty-server/src/engine/core-modules/open-api/utils/base-schema.util.ts   'title: `${getOrbivaProductName()} Api`,'
check "nav-source-code"   packages/twenty-front/src/modules/settings/hooks/useSettingsNavigationItems.tsx   'getOrbivaSourceCodeNavigationItem(t`Source code`),'
check "nav-community-hidden"   packages/twenty-front/src/modules/settings/hooks/useSettingsNavigationItems.tsx   "isHidden: true,"
check "nav-docs-hidden"   packages/twenty-front/src/modules/settings/hooks/useSettingsNavigationItems.tsx   "isHidden: getDocumentationUrl({}) === '',"
check "front-default-workspace-logo"   packages/twenty-front/src/modules/ui/navigation/navigation-drawer/constants/DefaultWorkspaceLogo.ts   "'/images/orbiva/app-icon-192.png'"
# Product icons (files in packages/twenty-front/public/images/orbiva/).
check "sign-in-default-logo"   packages/twenty-front/src/modules/auth/components/Logo.tsx   '/images/orbiva/app-icon-192.png'
check "push-notification-icon"   packages/twenty-front/public/service-worker.js   "icon: '/images/orbiva/app-icon-192.png',"
check "test-notification-icon"   packages/twenty-front/src/modules/settings/experience/hooks/useSendBrowserTestNotification.tsx   "icon: '/images/orbiva/app-icon-192.png',"
# Asset replaced in place: the onboarding and app-connection screens show it as the product logo.
check "onboarding-logo-asset"   packages/twenty-front/public/images/integrations/twenty-logo.svg   'M51.7 28.53A20 20 0 1 1 35.47 12.3'
for f in favicon.svg app-icon-180.png app-icon-192.png app-icon-512.png; do
  [ -f "packages/twenty-front/public/images/orbiva/$f" ] || { echo "MISSING PATCH: product-icon (images/orbiva/$f)"; fail=1; }
done
check "login-footer-links"   packages/twenty-front/src/modules/auth/sign-in-up/components/FooterNote.tsx   "<OrbivaFooterNote onBypass="
check "docs-url-branded"   packages/twenty-front/src/modules/support/utils/getDocumentationUrl.ts   "return getOrbivaLinkUrl('docs', null) ?? '';"
check "frontend-503-text"   packages/twenty-server/src/engine/core-modules/frontend/frontend.service.ts   ".send(this.orbivaHtmlBrandService.getUnavailableText());"
check "timeline-system-author"   packages/twenty-front/src/modules/activities/timeline-activities/utils/getTimelineActivityAuthorFullName.ts   "return getOrbivaBrand().productName;"
check "nav-default-link"   packages/twenty-front/src/modules/navigation-menu-item/edit/hooks/useNavigationMenuItemAddOptions.tsx   "name: getOrbivaBrand().productName,"
# Without ORBIVA_DOCS_URL getDocumentationUrl returns '': no blank tab.
check "open-url-skips-empty"   packages/twenty-front/src/utils/openUrlInNewTab.ts   "if (url.trim() === '') {"
# Sidebar in sections (Dia a dia, Crescer, Configurações): flag on by default, standard layout, upgrade.
check "sidebar-flag-default"   packages/twenty-server/src/engine/metadata-modules/workspace-feature-flags-map-cache/workspace-feature-flags-map-cache.service.ts   "structuredClone(ORBIVA_FEATURE_FLAG_DEFAULTS)"
check "sidebar-layout-new-workspaces"   packages/twenty-server/src/engine/workspace-manager/twenty-standard-application/utils/navigation-menu-item/build-standard-flat-navigation-menu-item-maps.util.ts   "return applyOrbivaNavigationLayoutToMaps({"
check "sidebar-layout-upgrade"   packages/twenty-server/src/database/commands/upgrade-version-command/2-63/2-63-upgrade-version-command.module.ts   "    OrbivaNavigationLayoutCommand,"
check "sidebar-section-limit"   packages/twenty-front/src/modules/navigation-menu-item/common/constants/NavigationMenuSectionVisibleItemLimit.ts   "NAVIGATION_MENU_SECTION_VISIBLE_ITEM_LIMIT = 10;"
# pt-BR labels: Leads (opportunity), Contatos (person) and the section/folder names.
check_po() { # check_po <name> <lingui-id> <msgstr>
  grep -A15 -F "#. js-lingui-id: $2" packages/twenty-server/src/engine/core-modules/i18n/locales/pt-BR.po | grep -m1 "^msgstr" | grep -qF "msgstr \"$3\"" \
    || { echo "MISSING PATCH: $1 (pt-BR.po $2)"; fail=1; }
}
for entry in "aflzUo:Leads" "98euLh:Lead" "LXazcQ:Leads" "JpA/cO:Lead" "WV1dio:Leads" \
  "CJTgMk:Contatos" "n+OC6R:Contato" "iJh5U7:Contatos" "F8wyAu:Contato" "w9vY/A:Contatos" \
  "3JWXMp:Dia a dia" "zSsbOe:Automações" "31bNPS:Crescer" "WT9wCL:Configurações"; do
  check_po "pt-BR-labels" "${entry%%:*}" "${entry#*:}"
done
# Dark sidebar in the light theme; its CSS keys on these drawer item class names.
check "sidebar-dark-theme"   packages/twenty-front/src/modules/app/components/DefaultLayoutNavigationDrawer.tsx   "<OrbivaSidebarTheme>"
check "sidebar-dark-theme-item-class"   packages/twenty-front/src/modules/ui/navigation/navigation-drawer/components/NavigationDrawerItem.tsx   'className={`navigation-drawer-item ${className'
check "sidebar-dark-theme-label-class"   packages/twenty-front/src/modules/ui/navigation/navigation-drawer/components/NavigationDrawerItem.tsx   'className="navigation-drawer-item-label"'
# Deal forms in a centred modal, opened by the deal status gestures; card footer on the funnel.
check "front-component-modal-click"   packages/twenty-front/src/modules/command-menu-item/hooks/useCommandMenuItemClick.ts   "isOrbivaModalFrontComponent(item.frontComponent));"
check "front-component-modal-frame"   packages/twenty-front/src/modules/command-menu-item/engine-command/components/HeadlessFrontComponentRendererEngineCommand.tsx   "<OrbivaFrontComponentPresentation"
# The modal shows "Carregando formulário…" while the component loads and a message if it cannot,
# instead of an empty white box (the fallbacks only reach the renderer through these props).
check "front-component-modal-loading"   packages/twenty-front/src/modules/command-menu-item/engine-command/components/HeadlessFrontComponentRendererEngineCommand.tsx   "loadingFallback={orbivaFallbacks.loadingFallback}"
check "front-component-modal-unavailable"   packages/twenty-front/src/modules/command-menu-item/engine-command/components/HeadlessFrontComponentRendererEngineCommand.tsx   "unavailableFallback={orbivaFallbacks.unavailableFallback}"
check "deal-status-form-field-edit"   packages/twenty-front/src/modules/object-record/record-field/ui/hooks/usePersistField.ts   "openOrbivaDealStatusForm({"
check "deal-status-form-board-drop"   packages/twenty-front/src/modules/object-record/record-drag/hooks/useProcessBoardCardDrop.ts   "openOrbivaDealStatusForm({"
check "deal-card-footer"   packages/twenty-front/src/modules/object-record/record-board/record-board-card/components/RecordBoardCard.tsx   "<OrbivaDealCardFooter recordId={recordId} />"
# Dropping a card on the funnel's last stage hands the stage options to the sale form opener.
check "deal-status-form-last-stage"   packages/twenty-front/src/modules/object-record/record-drag/hooks/useProcessBoardCardDrop.ts   "fieldOptions: selectFieldMetadataItem.options,"
# Funnel card: four standard card fields hidden for new workspaces, upgrade command for existing ones.
for key in byStageCreatedBy byStageCloseDate byStageCompany byStagePointOfContact; do
  grep -A10 "$key: createStandardViewFieldFlatMetadata" packages/twenty-server/src/engine/workspace-manager/twenty-standard-application/utils/view-field/compute-standard-opportunity-view-fields.util.ts \
    | grep -m1 "isVisible" | grep -qF "isVisible: false," \
    || { echo "MISSING PATCH: funnel-card-standard ($key)"; fail=1; }
done
check "funnel-card-upgrade"   packages/twenty-server/src/database/commands/upgrade-version-command/2-63/2-63-upgrade-version-command.module.ts   "    OrbivaFunnelCardCommand,"
# The board query also loads the fields the funnel card footer reads.
check "deal-card-footer-fields"   packages/twenty-front/src/modules/object-record/record-index/hooks/useRecordIndexGroupCommonQueryVariables.ts   "...getOrbivaDealCardFieldMetadataIds({"
# The modal frame only sees modal components while a command mount still renders them there.
check "front-component-modal-still-mounted"   packages/twenty-front/src/modules/command-menu-item/engine-command/constants/EngineComponentKeyHeadlessComponentMap.tsx   "<HeadlessFrontComponentRendererEngineCommand />"
# Design tokens and Sora (modules/orbiva/theme, public/fonts/orbiva): loaded with the app.
check "design-tokens"   packages/twenty-front/src/index.tsx   "import '@/orbiva/theme/orbiva-theme.css';"
for f in Sora.woff2 Sora-OFL.txt; do
  [ -f "packages/twenty-front/public/fonts/orbiva/$f" ] || { echo "MISSING PATCH: display-font (fonts/orbiva/$f)"; fail=1; }
done
# Sidebar at the board's width; its CSS keys on the active row's aria-current and the section title class.
check "sidebar-width"   packages/twenty-front/src/modules/ui/navigation/navigation-drawer/constants/NavigationDrawerConstraints.ts   "default: 248,"
check "sidebar-active-row-state"   packages/twenty-front/src/modules/ui/navigation/navigation-drawer/components/NavigationDrawerItem.tsx   "active && !isRowButton ? ariaCurrentWhenActive : undefined"
check "sidebar-section-title-class"   packages/twenty-front/src/modules/ui/navigation/navigation-drawer/components/NavigationDrawerSectionTitle.tsx   'className="section-title-container"'
# Page header of object and app pages; the page colour keys on the page surface attribute.
check "page-header-object-pages"   packages/twenty-front/src/modules/object-record/record-index/components/RecordIndexPageHeader.tsx   "<OrbivaPageHeader>"
check "page-header-app-pages"   packages/twenty-front/src/pages/page-layout/StandalonePageHeader.tsx   "<OrbivaPageHeader>"
check "page-surface-attribute"   packages/twenty-front/src/modules/ui/layout/page/components/PageCardLayout.tsx   'data-page-surface="main"'
# Kanban look (modules/orbiva/theme/orbiva-board.css): its own hooks, and the upstream attributes it keys on.
check "board-look-root"   packages/twenty-front/src/modules/object-record/record-board/components/RecordBoard.tsx   "data-orbiva-board"
check "board-look-column-header"   packages/twenty-front/src/modules/object-record/record-board/record-board-column/components/RecordBoardColumnHeader.tsx   "data-orbiva-board-column-header"
check "board-look-column-title"   packages/twenty-front/src/modules/object-record/record-board/record-board-column/components/RecordBoardColumnHeader.tsx   "<StyledLeftContainer data-orbiva-board-column-title>"
check "board-look-column-body-still-marked"   packages/twenty-front/src/modules/object-record/record-board/record-board-column/components/RecordBoardColumn.tsx   "data-record-board-column-id={recordBoardColumnId}"
check "board-look-card-still-marked"   packages/twenty-front/src/modules/object-record/record-board/record-board-card/components/RecordBoardCard.tsx   "data-active={isRecordBoardCardActive}"
# The card quick action buttons rely on the drag sensor ignoring buttons.
# Opportunity cards skip empty field rows (modules/orbiva/deal-card/hooks/useIsOrbivaDealCardFieldHidden.ts).
check "card-empty-fields-hidden"   packages/twenty-front/src/modules/object-record/record-board/record-board-card/components/RecordBoardCardBody.tsx   "if (isOrbivaDealCardFieldHidden(correspondingFieldDefinition)) {"
check "card-quick-actions-no-drag"   packages/twenty-front/src/modules/ui/utilities/drag-and-drop/utils/shouldPreventDragActivation.ts   "'button:not([disabled])',"
# The modal overlay replaces the variable the dialog backdrop paints with.
check "modal-overlay-variable"   packages/twenty-ui/src/primitives/surfaces/internal/Dialog.module.scss   "background: var(--t-background-overlay-primary);"
# Board shell (orbiva.19): sidebar top, footer link and unanswered badge; header subtitle,
# "Novo lead" and avatar; Leads filter row, column totals and card title; sidebar items the
# board does not have, switched off by the standard builder and an upgrade command.
check "sidebar-board-header"   packages/twenty-front/src/modules/navigation/components/AppNavigationDrawer.tsx   "header={<OrbivaNavigationDrawerHeader />}"
check "sidebar-board-fixed-rows"   packages/twenty-front/src/modules/navigation/components/AppNavigationDrawer.tsx   "<OrbivaNavigationDrawerFixedRows />"
check "sidebar-board-footer"   packages/twenty-front/src/modules/navigation/components/AppNavigationDrawer.tsx   "<OrbivaNavigationDrawerFooter />"
check "sidebar-settings-section-in-footer"   packages/twenty-front/src/modules/navigation-menu-item/display/containers/components/NavigationMenuSectionList.tsx   "sections.filter(isOrbivaListedNavigationSection)"
check "sidebar-unanswered-badge"   packages/twenty-front/src/modules/navigation-menu-item/display/page-layout/components/NavigationMenuItemPageLayoutDisplay.tsx   "trailingIcon={getOrbivaNavigationItemTrailing(item)}"
# The footer and the strip it replaces rely on the drawer's mode switch and the section container type.
check "sidebar-board-tab-switch-still-wired"   packages/twenty-front/src/modules/navigation/hooks/useSwitchNavigationDrawerTab.ts   "navigateSettings(SettingsPath.ProfilePage);"
check "sidebar-board-items-upgrade"   packages/twenty-server/src/database/commands/upgrade-version-command/2-63/2-63-upgrade-version-command.module.ts   "    OrbivaNavigationBoardItemsCommand,"
check "sidebar-board-items-new-workspaces"   packages/twenty-server/src/engine/core-modules/orbiva/navigation/orbiva-navigation-layout.util.ts   "computeOrbivaHiddenNavigationItemOperations({"
check "page-header-index-subtitle"   packages/twenty-front/src/modules/object-record/record-index/components/RecordIndexPageHeader.tsx   "tag={<OrbivaRecordIndexHeaderSubtitle />}"
check "page-header-index-new-lead"   packages/twenty-front/src/modules/object-record/record-index/components/RecordIndexPageHeader.tsx   "<OrbivaRecordIndexNewLeadButton />"
check "page-header-index-user-menu"   packages/twenty-front/src/modules/object-record/record-index/components/RecordIndexPageHeader.tsx   "<OrbivaUserMenu />"
check "page-header-index-create-hidden"   packages/twenty-front/src/modules/command-menu-item/components/RecordIndexCommandMenu.tsx   "hiddenEngineComponentKey={orbivaHiddenCommandKey}"
check "page-header-app-copy"   packages/twenty-front/src/pages/page-layout/StandalonePageHeader.tsx   "useOrbivaStandalonePageHeader(navigationMenuItem)"
check "page-header-app-subtitle"   packages/twenty-front/src/pages/page-layout/StandalonePageHeader.tsx   "tag={<OrbivaPageHeaderSubtitle text={orbivaHeader.subtitle} />}"
check "page-header-app-actions"   packages/twenty-front/src/pages/page-layout/StandalonePageHeader.tsx   "<OrbivaUserMenu />"
# The page header subtitle is the PageCardHeader tag, drawn after the title.
check "page-header-tag-still-rendered"   packages/twenty-front/src/modules/ui/layout/page/components/PageCardHeader.tsx   "{tag}"
check "leads-filter-row"   packages/twenty-front/src/modules/object-record/record-index/components/RecordIndexViewBar.tsx   "<OrbivaLeadsViewBar"
check "leads-column-totals"   packages/twenty-front/src/modules/object-record/record-board/record-board-column/components/RecordBoardColumnHeader.tsx   "<OrbivaBoardColumnSummary groupValue={columnDefinition.value} />"
check "deal-card-title"   packages/twenty-front/src/modules/object-record/record-board/record-board-card/components/RecordBoardCardHeader.tsx   "...getOrbivaDealCardChipProps({"
check "deal-card-subtitle"   packages/twenty-front/src/modules/object-record/record-board/record-board-card/components/RecordBoardCardHeader.tsx   "<OrbivaDealCardSubtitle recordId={recordId} />"
check "deal-card-contact-phone"   packages/twenty-front/src/modules/object-record/record-index/hooks/useRecordIndexGroupCommonQueryVariables.ts   "withOrbivaDealCardGqlFields({"
# The card checkbox moves by its class name; the modal frame keys on the dialog viewport test id.
check "deal-card-checkbox-class"   packages/twenty-front/src/modules/object-record/record-board/record-board-card/components/RecordBoardCardHeader.tsx   'className="checkbox-container"'
check "modal-viewport-test-id"   packages/twenty-front/src/modules/ui/layout/dialog/components/DialogInstance.tsx   'data-testid="dialog-viewport"'
# orbiva.21: forms opened from an app page as the centred modal; named view items and titles.
check "front-component-modal-from-page"   packages/twenty-front/src/modules/front-components/hooks/useFrontComponentExecutionContext.ts   "openOrbivaModalFrontComponentFromPage({"
check "sidebar-named-view-item"   packages/twenty-front/src/modules/navigation-menu-item/display/object/components/NavigationDrawerItemForObjectMetadataItem.tsx   "getOrbivaNamedViewNavigationItem(navigationMenuItem)"
check "page-header-named-view-title"   packages/twenty-front/src/modules/object-record/record-index/components/RecordIndexPageHeader.tsx   "useOrbivaNamedViewTitle(contextStoreCurrentViewId)"
# orbiva.22: full money on funnel cards, yes/no filter chips in the user's language.
check "deal-card-full-money"   packages/twenty-front/src/modules/ui/field/display/components/CurrencyDisplay.tsx   "useOrbivaDealCardCurrencyFormat(amountToDisplay)"
check "filter-chip-boolean-label"   packages/twenty-front/src/modules/object-record/record-filter/hooks/useGetRecordFilterDisplayValue.ts   "getOrbivaBooleanFilterDisplayValue(recordFilter.value)"
# orbiva.25: pt-BR words a client sees on a new account; default role of invited members.
check "front-pt-br-workspace"   packages/twenty-front/src/locales/generated/pt-BR.ts   '\"pmUArF\":[\"Espaço de trabalho\"]'
check "front-pt-br-empty-list"   packages/twenty-front/src/locales/generated/pt-BR.ts   '\"c6uZUV\":[\"Adicione o primeiro registro manualmente.\"]'
check "admin-default-role"   packages/twenty-server/src/engine/core-modules/orbiva/admin/orbiva-admin.controller.ts   "@Put('workspaces/:workspaceId/default-role')"
# The default role only matters while a member who joins without a role still gets it.
check "default-role-still-wired"   packages/twenty-server/src/engine/core-modules/user-workspace/user-workspace.service.ts   "const resolvedRoleId = roleId ?? workspace.defaultRoleId;"
# orbiva.27: new members start in pt-BR, whatever the browser language.
check "new-user-locale"   packages/twenty-server/src/engine/core-modules/auth/services/sign-in-up.service.ts   "locale: getOrbivaDefaultUserLocale(this.twentyConfigService),"
check "front-initial-locale-pt-br"   packages/twenty-front/src/utils/i18n/initialI18nActivate.ts   "let locale: keyof typeof APP_LOCALES = APP_LOCALES['pt-BR'];"
if grep -q "fromNavigator" packages/twenty-front/src/utils/i18n/initialI18nActivate.ts; then
  echo "MISSING PATCH: front-initial-locale-no-browser (initialI18nActivate reads the browser language again)"; fail=1
fi
if [ "$(grep -c "ENV THREADS_WORKER_INIT_TIMEOUT=120000" packages/twenty-docker/twenty/Dockerfile)" != "2" ]; then
  echo "MISSING PATCH: build-worker-timeout (Dockerfile must set it in both build stages)"; fail=1
fi
# Absence check: the Code step must not come back into the workflow action picker.
if grep -qE "^\s*CODE_ACTION," packages/twenty-front/src/modules/workflow/workflow-steps/workflow-actions/constants/CoreActions.ts; then
  echo "MISSING PATCH: workflow-code-step-hidden (CoreActions.ts lists CODE_ACTION again)"; fail=1
fi
exit $fail
