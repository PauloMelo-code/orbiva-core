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

import { useNavigationDrawerExpanded } from '@/ui/navigation/navigation-drawer/hooks/useNavigationDrawerExpanded';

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

// A row whose first element is a span is a sub-item (its tree connector): it keeps Twenty's
// 28px height, padding and icon so the connector lines still join.
const TOP_LEVEL_ROW =
  '.navigation-drawer-item:not(:has(> div > span:first-child))';

// Rows follow the board while the drawer is expanded (the collapsed rail keeps its 32px
// squares): 44px, Inter 15, 20px icon, round 10px corners, 12px section labels. Icons are
// monochrome everywhere, as on the board (and readable on the accent row).
// The active row uses the workspace accent (Violeta #5B3DF0 by default: white text 6.2:1,
// row against the sidebar 3.1:1), hovered or not: `&&` outranks the hover rules of the drawer
// item and of its editable wrapper (`:hover .navigation-drawer-item`, a lazily loaded chunk),
// which used to win while the pointer stayed on the row just clicked. The focus ring is white
// so it shows on the active row too. All rules key on the drawer item's class and ARIA state;
// if upstream renames them the rows fall back to Twenty's own styles.
const StyledSidebar = styled.div`
  height: 100%;

  &[data-orbiva-palette='true'] {
    background: ${themeCssVariables.background.primary};
    scrollbar-color: ${themeCssVariables.border.color.medium} transparent;
  }

  &[data-orbiva-expanded='true'] .navigation-drawer-item {
    border-radius: var(--orbiva-radius-control, 10px);
    corner-shape: round;
    font-size: var(--orbiva-font-size-15, 15px);
  }

  &[data-orbiva-expanded='true'] ${TOP_LEVEL_ROW} {
    height: var(--orbiva-control-height, 44px);
    padding-left: 12px;
  }

  &[data-orbiva-expanded='true'] ${TOP_LEVEL_ROW} > div > div:first-child > svg {
    height: 20px;
    width: 20px;
  }

  /* Under the board's top (OrbivaNavigationDrawerHeader) the drawer content keeps the board's
     14px from both sides, so the rows line up with the account card and the search field. */
  & [data-orbiva-sidebar-header] + div {
    padding-left: 14px;
    padding-right: 12px;
  }

  & .navigation-drawer-item svg.tabler-icon {
    stroke: currentColor;
  }

  &[data-orbiva-expanded='true'] .section-title-container [data-size] {
    color: ${themeCssVariables.font.color.tertiary};
    font-size: var(--orbiva-font-size-12, 12px);
    font-weight: ${themeCssVariables.font.weight.semiBold};
    letter-spacing: 0.04em;
  }

  && .navigation-drawer-item[aria-current],
  && .navigation-drawer-item:has(.navigation-drawer-item-label[aria-current]) {
    background: ${themeCssVariables.color.blue};
    color: ${themeCssVariables.font.color.onAccent};
  }

  && .navigation-drawer-item[aria-current] .navigation-drawer-item-label span,
  && .navigation-drawer-item-label[aria-current] span {
    font-weight: ${themeCssVariables.font.weight.semiBold};
  }

  && .navigation-drawer-item:focus-visible,
  && .navigation-drawer-item:has(.navigation-drawer-item-label:focus-visible) {
    outline: 2px solid ${themeCssVariables.font.color.primary};
    outline-offset: -2px;
  }
`;

type OrbivaSidebarThemeProps = {
  children: ReactNode;
};

// Board-sized rows in both themes on desktop. In the light theme the drawer also gets the
// dark theme with the board palette; in the dark theme its colours stay Twenty's. On mobile
// the main menu is a light page, so it and its settings drawer stay as upstream.
export const OrbivaSidebarTheme = ({ children }: OrbivaSidebarThemeProps) => {
  const colorScheme = useThemeColorScheme();
  const isMobile = useIsMobile();
  const isExpanded = useNavigationDrawerExpanded();

  if (isMobile) {
    return <>{children}</>;
  }

  const hasPalette = colorScheme !== 'dark';

  const sidebar = (
    <StyledSidebar
      data-orbiva-palette={hasPalette}
      data-orbiva-expanded={isExpanded}
    >
      {children}
    </StyledSidebar>
  );

  if (!hasPalette) {
    return sidebar;
  }

  return (
    <ThemeProvider
      colorScheme="dark"
      applyToRoot={false}
      overrides={ORBIVA_SIDEBAR_THEME_OVERRIDES}
    >
      {sidebar}
    </ThemeProvider>
  );
};
