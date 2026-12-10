/* oxlint-disable twenty/no-hardcoded-colors --
   the palette below is the sidebar's theme: values of the approved Orbiva design that the
   twenty-ui themes do not have */
import { styled } from '@linaria/react';
import { type ReactNode } from 'react';
import {
  ThemeProvider,
  themeCssVariables,
  useThemeColorScheme,
} from 'twenty-ui/theme';
import { useIsMobile } from 'twenty-ui/utilities';

// Colours of the approved sidebar (Orbiva docs/fase-1/desenhos/Main.dc.html) on top of the
// dark theme. Contrast on #0C0B14: #FFFFFF 19:1, #C9C6DA 11.7:1, #9A96B0 6.8:1,
// #8A86A0 5.6:1.
const ORBIVA_SIDEBAR_THEME_OVERRIDES = {
  '--t-background-primary': '#0C0B14',
  '--t-font-color-primary': '#FFFFFF',
  '--t-font-color-secondary': '#C9C6DA',
  '--t-font-color-tertiary': '#9A96B0',
  '--t-font-color-light': '#8A86A0',
  '--t-border-color-medium': '#2E2C40',
  '--t-border-color-light': '#2E2C40',
};

// The active row uses the workspace accent (Violeta #5B3DF0 by default: white text 6.2:1,
// row against the sidebar 3.1:1). The focus ring is white so it shows on the active row too.
// Both rules key on the drawer item's class and ARIA state; if upstream renames them the
// rows fall back to the dark theme's own active and focus styles.
const StyledSidebar = styled.div`
  background: ${themeCssVariables.background.primary};
  height: 100%;
  scrollbar-color: ${themeCssVariables.border.color.medium} transparent;

  & .navigation-drawer-item[aria-current],
  & .navigation-drawer-item:has(.navigation-drawer-item-label[aria-current]) {
    background: ${themeCssVariables.color.blue};
    color: ${themeCssVariables.font.color.onAccent};
  }

  & .navigation-drawer-item:focus-visible,
  & .navigation-drawer-item:has(.navigation-drawer-item-label:focus-visible) {
    outline: 2px solid ${themeCssVariables.font.color.primary};
    outline-offset: -2px;
  }
`;

type OrbivaSidebarThemeProps = {
  children: ReactNode;
};

// Dark sidebar next to the light content. In the dark theme everything is dark already;
// on mobile the main menu is a light page, so its settings drawer stays light as well.
export const OrbivaSidebarTheme = ({ children }: OrbivaSidebarThemeProps) => {
  const colorScheme = useThemeColorScheme();
  const isMobile = useIsMobile();

  if (colorScheme === 'dark' || isMobile) {
    return <>{children}</>;
  }

  return (
    <ThemeProvider
      colorScheme="dark"
      applyToRoot={false}
      overrides={ORBIVA_SIDEBAR_THEME_OVERRIDES}
    >
      <StyledSidebar>{children}</StyledSidebar>
    </ThemeProvider>
  );
};
