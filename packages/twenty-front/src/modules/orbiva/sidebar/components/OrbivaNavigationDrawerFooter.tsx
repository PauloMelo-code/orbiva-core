import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { Link, useLocation } from 'react-router-dom';
import { NavigationMenuItemType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconSettings } from 'twenty-ui/icon';
import { useIcons } from 'twenty-ui/icon/provider';
import { themeCssVariables } from 'twenty-ui/theme';

import { getLinkNavigationMenuItemComputedLink } from '@/navigation-menu-item/common/utils/getLinkNavigationMenuItemComputedLink';
import { useNavigationMenuItemsData } from '@/navigation-menu-item/display/hooks/useNavigationMenuItemsData';
import { getPageLayoutNavigationMenuItemComputedLink } from '@/navigation-menu-item/display/page-layout/utils/getPageLayoutNavigationMenuItemComputedLink';
import { useIsSettingsDrawer } from '@/navigation/hooks/useIsSettingsDrawer';
import { useSwitchNavigationDrawerTab } from '@/navigation/hooks/useSwitchNavigationDrawerTab';
import { ORBIVA_SETTINGS_SECTION_UNIVERSAL_IDENTIFIER } from '@/orbiva/sidebar/constants/OrbivaNavigationIdentifiers';
import { useIsOrbivaSidebarLayout } from '@/orbiva/sidebar/hooks/useIsOrbivaSidebarLayout';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { NavigationDrawerItem } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerItem';
import { NAVIGATION_DRAWER_TABS } from '@/ui/navigation/states/navigationDrawerTabs';

const ORBIVA_SETTINGS_FOOTER_DROPDOWN_ID = 'orbiva-settings-footer-dropdown';

// Pinned to the bottom of the drawer, as the board's "margin-top: auto" link.
const StyledFooter = styled.div`
  margin-top: auto;
  padding: 8px 0 4px;
`;

// Same metrics as the drawer rows of the board (44px, Inter 15, 20px icon, 10px corners).
const StyledTrigger = styled.button`
  align-items: center;
  background: transparent;
  border: 0;
  border-radius: var(--orbiva-radius-control);
  color: ${themeCssVariables.font.color.secondary};
  cursor: pointer;
  display: flex;
  font-family: var(--orbiva-font-body);
  font-size: var(--orbiva-font-size-15);
  gap: 12px;
  height: var(--orbiva-control-height);
  padding: 0 12px;
  width: 100%;

  &:hover,
  &[data-popup-open] {
    background: ${themeCssVariables.background.transparent.light};
    color: ${themeCssVariables.font.color.primary};
  }

  &[aria-current] {
    background: ${themeCssVariables.color.blue};
    color: ${themeCssVariables.font.color.onAccent};
    font-weight: 600;
  }

  &:focus-visible {
    outline: 2px solid ${themeCssVariables.font.color.primary};
    outline-offset: -2px;
  }
`;

// Configurações as the board's single footer link. The server's Configurações section
// (Regras de negócio, Números de WhatsApp and whatever apps add there) is not listed among the
// sections (NavigationMenuSectionList skips it outside edit mode): this link opens a menu
// with those pages and Twenty's own settings. Without such pages it goes straight to the
// settings. Page, link and native-page entries are offered; other entry types stay reachable
// through the sidebar editor.
export const OrbivaNavigationDrawerFooter = () => {
  const { t } = useLingui();
  const { getIcon } = useIcons();
  const location = useLocation();
  const isOrbivaSidebarLayout = useIsOrbivaSidebarLayout();
  const isSettingsDrawer = useIsSettingsDrawer();
  const { switchNavigationDrawerTab } = useSwitchNavigationDrawerTab();
  const { workspaceNavigationMenuItems } = useNavigationMenuItemsData();

  if (!isOrbivaSidebarLayout || isSettingsDrawer) {
    return null;
  }

  const openSettings = () =>
    switchNavigationDrawerTab(NAVIGATION_DRAWER_TABS.SETTINGS);

  const section = workspaceNavigationMenuItems.find(
    (item) =>
      item.universalIdentifier === ORBIVA_SETTINGS_SECTION_UNIVERSAL_IDENTIFIER,
  );
  const entries = isDefined(section)
    ? workspaceNavigationMenuItems
        .filter((item) => item.parentId === section.id)
        .sort((a, b) => a.position - b.position)
        .map((item) => ({
          item,
          link:
            item.type === NavigationMenuItemType.PAGE_LAYOUT
              ? getPageLayoutNavigationMenuItemComputedLink(item)
              : item.type === NavigationMenuItemType.LINK
                ? getLinkNavigationMenuItemComputedLink(item)
                : '',
        }))
        .filter(({ link }) => link !== '')
    : [];

  if (entries.length === 0) {
    return (
      <StyledFooter>
        <NavigationDrawerItem
          label={t`Settings`}
          Icon={IconSettings}
          onClick={openSettings}
          triggerEvent="CLICK"
        />
      </StyledFooter>
    );
  }

  const isOnEntry = entries.some(({ link }) => link === location.pathname);

  return (
    <StyledFooter>
      <DropdownRoot dropdownId={ORBIVA_SETTINGS_FOOTER_DROPDOWN_ID} type="menu">
        <Dropdown.Trigger
          render={
            <StyledTrigger
              type="button"
              aria-current={isOnEntry ? 'page' : undefined}
              data-orbiva-settings-footer
            />
          }
        >
          <IconSettings size={20} stroke={1.8} aria-hidden />
          {t`Settings`}
        </Dropdown.Trigger>
        <DropdownContent side="top" align="start" sideOffset={4}>
          <Dropdown.Section>
            {entries.map(({ item, link }) => {
              const Icon = isDefined(item.icon) ? getIcon(item.icon) : null;

              return (
                <Dropdown.ActionItem
                  key={item.id}
                  startIcon={isDefined(Icon) ? <Icon /> : undefined}
                  render={<Link to={link} />}
                >
                  {item.name ?? ''}
                </Dropdown.ActionItem>
              );
            })}
          </Dropdown.Section>
          <Dropdown.Separator />
          <Dropdown.Section>
            <Dropdown.ActionItem
              startIcon={<IconSettings />}
              onClick={openSettings}
            >
              {t`Account settings`}
            </Dropdown.ActionItem>
          </Dropdown.Section>
        </DropdownContent>
      </DropdownRoot>
    </StyledFooter>
  );
};
