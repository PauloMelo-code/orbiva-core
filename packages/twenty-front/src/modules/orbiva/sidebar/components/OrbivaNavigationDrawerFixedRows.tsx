import { useLingui } from '@lingui/react/macro';
import { NavigationMenuItemType } from 'twenty-shared/types';
import { IconMessageCirclePlus } from 'twenty-ui/icon';

import { useSwitchToNewAiChatInInboxChannel } from '@/inbox/hooks/useSwitchToNewAiChatInInboxChannel';
import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { useWorkspaceNavigationMenuContainers } from '@/navigation-menu-item/display/hooks/useWorkspaceNavigationMenuContainers';
import { MainNavigationDrawerFixedRows } from '@/navigation/components/MainNavigationDrawerFixedRows';
import { MainNavigationDrawerTabSwitcher } from '@/navigation/components/MainNavigationDrawerTabSwitcher';
import { useActiveNavigationDrawerTab } from '@/navigation/hooks/useActiveNavigationDrawerTab';
import { useIsOrbivaSidebarLayout } from '@/orbiva/sidebar/hooks/useIsOrbivaSidebarLayout';
import { useHasPermissionFlag } from '@/settings/roles/hooks/useHasPermissionFlag';
import { NavigationDrawerItem } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerItem';
import { NAVIGATION_DRAWER_TABS } from '@/ui/navigation/states/navigationDrawerTabs';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { PermissionFlagType } from '~/generated-metadata/graphql';

// The board's sidebar has no "Novo chat de IA" row: AI chat stays one click away through the
// header's "Perguntar à IA" button (side panel) and the command menu. Set to true to bring the
// row back.
const ORBIVA_SHOW_NEW_AI_CHAT_ROW = false;

// Rows above the sections. With the board's top the search row moves into the header field
// and the mode strip (Início / IA / Configurações) goes away, Configurações being the footer
// link. The strip comes back whenever it is the way out: in the AI chat or settings modes,
// with custom sidebar tabs, or while the sidebar is being edited.
export const OrbivaNavigationDrawerFixedRows = () => {
  const { t } = useLingui();
  const isOrbivaSidebarLayout = useIsOrbivaSidebarLayout();
  const activeNavigationDrawerTab = useActiveNavigationDrawerTab();
  const isLayoutCustomizationModeEnabled = useAtomStateValue(
    isLayoutCustomizationModeEnabledState,
  );
  const navigationMenuTabs = useWorkspaceNavigationMenuContainers({
    type: NavigationMenuItemType.TAB,
    containerId: null,
  });
  const hasAiPermission = useHasPermissionFlag(PermissionFlagType.AI);
  const { switchToNewAiChat } = useSwitchToNewAiChatInInboxChannel();

  if (!isOrbivaSidebarLayout) {
    return (
      <>
        <MainNavigationDrawerTabSwitcher />
        <MainNavigationDrawerFixedRows />
      </>
    );
  }

  const shouldShowModeStrip =
    activeNavigationDrawerTab !== NAVIGATION_DRAWER_TABS.NAVIGATION_MENU ||
    navigationMenuTabs.length > 0 ||
    isLayoutCustomizationModeEnabled;

  return (
    <>
      {shouldShowModeStrip && <MainNavigationDrawerTabSwitcher />}
      {ORBIVA_SHOW_NEW_AI_CHAT_ROW && hasAiPermission && (
        <NavigationDrawerItem
          label={t`New AI chat`}
          Icon={IconMessageCirclePlus}
          onClick={switchToNewAiChat}
          triggerEvent="CLICK"
        />
      )}
    </>
  );
};
