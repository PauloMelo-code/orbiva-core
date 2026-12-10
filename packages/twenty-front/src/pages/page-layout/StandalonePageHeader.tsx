import { StandalonePageCommandMenu } from '@/command-menu-item/components/StandalonePageCommandMenu';
import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { navigationMenuItemsSelector } from '@/navigation-menu-item/common/states/navigationMenuItemsSelector';
import { OrbivaGlobalNewLeadButton } from '@/orbiva/page-header/components/OrbivaNewLeadButton';
import { OrbivaPageHeader } from '@/orbiva/page-header/components/OrbivaPageHeader';
import { OrbivaPageHeaderSubtitle } from '@/orbiva/page-header/components/OrbivaPageHeaderSubtitle';
import { OrbivaUserMenu } from '@/orbiva/page-header/components/OrbivaUserMenu';
import { useOrbivaStandalonePageHeader } from '@/orbiva/page-header/hooks/useOrbivaStandalonePageHeader';
import { SidePanelToggleButton } from '@/side-panel/components/SidePanelToggleButton';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { isDefined } from 'twenty-shared/utils';
import { useIcons } from 'twenty-ui/icon/provider';
import { useTheme } from 'twenty-ui/theme';

type StandalonePageHeaderProps = {
  pageLayoutId: string;
};

export const StandalonePageHeader = ({
  pageLayoutId,
}: StandalonePageHeaderProps) => {
  const { getIcon } = useIcons();
  const theme = useTheme();
  const navigationMenuItems = useAtomStateValue(navigationMenuItemsSelector);
  const isLayoutCustomizationModeEnabled = useAtomStateValue(
    isLayoutCustomizationModeEnabledState,
  );

  const navigationMenuItem = navigationMenuItems.find(
    (item) => item.pageLayoutId === pageLayoutId,
  );

  const orbivaHeader = useOrbivaStandalonePageHeader(navigationMenuItem);
  const title = orbivaHeader.title ?? navigationMenuItem?.name ?? '';
  const Icon = isDefined(navigationMenuItem?.icon)
    ? getIcon(navigationMenuItem.icon)
    : undefined;

  return (
    <OrbivaPageHeader>
      <PageCardHeader
        icon={
          isDefined(Icon) ? <Icon size={theme.icon.size.md} /> : undefined
        }
        title={title}
        tag={<OrbivaPageHeaderSubtitle text={orbivaHeader.subtitle} />}
        actionButton={
          <>
            {orbivaHeader.hasNewLead && <OrbivaGlobalNewLeadButton />}
            <StandalonePageCommandMenu />
            {!isLayoutCustomizationModeEnabled && <SidePanelToggleButton />}
            <OrbivaUserMenu />
          </>
        }
      />
    </OrbivaPageHeader>
  );
};
