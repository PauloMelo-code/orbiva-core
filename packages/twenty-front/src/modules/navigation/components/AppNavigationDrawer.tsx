import { GettingStartedSidebarCard } from '@/getting-started/components/GettingStartedSidebarCard';
import { useIsSettingsDrawer } from '@/navigation/hooks/useIsSettingsDrawer';

import { MainNavigationDrawerContent } from '@/navigation/components/MainNavigationDrawerContent';
import { MainNavigationDrawerContextMenu } from '@/navigation/components/MainNavigationDrawerContextMenu';
import { OrbivaNavigationDrawerFixedRows } from '@/orbiva/sidebar/components/OrbivaNavigationDrawerFixedRows';
import { OrbivaNavigationDrawerFooter } from '@/orbiva/sidebar/components/OrbivaNavigationDrawerFooter';
import { OrbivaNavigationDrawerHeader } from '@/orbiva/sidebar/components/OrbivaNavigationDrawerHeader';
import { NavigationDrawerModeTransition } from '@/navigation/components/NavigationDrawerModeTransition';
import { SettingsNavigationDrawerContent } from '@/navigation/components/SettingsNavigationDrawerContent';
import { NavigationDrawer } from '@/ui/navigation/navigation-drawer/components/NavigationDrawer';
import { NavigationDrawerFixedContent } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerFixedContent';
import { useIsMobile } from 'twenty-ui/utilities';

export type AppNavigationDrawerProps = {
  className?: string;
};

export const AppNavigationDrawer = ({
  className,
}: AppNavigationDrawerProps) => {
  const isMobile = useIsMobile();
  const isSettingsDrawer = useIsSettingsDrawer();

  // The main navigation is the home page on mobile, not a drawer.
  if (isMobile && !isSettingsDrawer) {
    return null;
  }

  return (
    <NavigationDrawer className={className} header={<OrbivaNavigationDrawerHeader />}>
      <MainNavigationDrawerContextMenu>
        {/* Mobile switches modes from the bottom navigation bar instead. */}
        {!isMobile && (
          <NavigationDrawerFixedContent>
            <OrbivaNavigationDrawerFixedRows />
          </NavigationDrawerFixedContent>
        )}

        <NavigationDrawerModeTransition>
          {isSettingsDrawer ? (
            <SettingsNavigationDrawerContent />
          ) : (
            <MainNavigationDrawerContent />
          )}
        </NavigationDrawerModeTransition>
      </MainNavigationDrawerContextMenu>
      {!isSettingsDrawer && <GettingStartedSidebarCard />}
      <OrbivaNavigationDrawerFooter />
    </NavigationDrawer>
  );
};
