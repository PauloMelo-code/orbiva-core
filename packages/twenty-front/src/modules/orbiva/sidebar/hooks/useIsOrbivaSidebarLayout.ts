import { useIsMobile } from 'twenty-ui/utilities';

import { useNavigationDrawerExpanded } from '@/ui/navigation/navigation-drawer/hooks/useNavigationDrawerExpanded';
import { useIsFeatureEnabled } from '@/workspace/hooks/useIsFeatureEnabled';
import { FeatureFlagKey } from '~/generated-metadata/graphql';

// The board's sidebar top (brand, account card, search field) and footer link apply to the
// expanded desktop drawer of the sectioned sidebar. Collapsed, on mobile, or without the
// sectioned sidebar the drawer stays as upstream.
export const useIsOrbivaSidebarLayout = () => {
  const isMobile = useIsMobile();
  const isExpanded = useNavigationDrawerExpanded();
  const isCustomizableSidebarEnabled = useIsFeatureEnabled(
    FeatureFlagKey.IS_CUSTOMIZABLE_SIDEBAR_ENABLED,
  );

  return !isMobile && isExpanded && isCustomizableSidebarEnabled;
};
