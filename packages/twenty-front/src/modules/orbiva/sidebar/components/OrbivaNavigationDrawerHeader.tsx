import { styled } from '@linaria/react';
import { IconSearch } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';

import { MediaAccessIndicator } from '@/media-access/components/MediaAccessIndicator';
import { MainNavigationDrawerEditButton } from '@/navigation/components/MainNavigationDrawerEditButton';
import { NavigationDrawerHeader } from '@/navigation/components/NavigationDrawerHeader';
import { getOrbivaBrand } from '@/orbiva/brand/utils/getOrbivaBrand';
import { OrbivaAccountCard } from '@/orbiva/sidebar/components/OrbivaAccountCard';
import { useIsOrbivaSidebarLayout } from '@/orbiva/sidebar/hooks/useIsOrbivaSidebarLayout';
import { useOpenRecordsSearchPageInSidePanel } from '@/side-panel/hooks/useOpenRecordsSearchPageInSidePanel';
import { NavigationDrawerCollapseButton } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerCollapseButton';

// Top of the board's sidebar (Main.dc.html): product mark and name, the account card and the
// "Buscar em tudo" field, 20px apart, 14px from the sides.
const StyledHeader = styled.div`
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 20px;
  padding: 20px 14px 16px;
  user-select: none;
`;

const StyledBrandRow = styled.div`
  align-items: center;
  display: flex;
  gap: 8px;
  min-width: 0;
  padding: 0 0 0 8px;
`;

const StyledBrand = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.primary};
  display: flex;
  flex: 1 1 auto;
  font-family: var(--orbiva-font-display);
  font-size: var(--orbiva-font-size-24);
  font-weight: 600;
  gap: 8px;
  letter-spacing: -0.04em;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
`;

const StyledActions = styled.div`
  align-items: center;
  display: flex;
  flex-shrink: 0;
  gap: 2px;
`;

// The board's field look; a button, since it opens the search panel (which has the input).
const StyledSearchButton = styled.button`
  align-items: center;
  background: var(--orbiva-sidebar-field);
  border: 0;
  border-radius: var(--orbiva-radius-control);
  color: var(--orbiva-sidebar-label);
  cursor: pointer;
  display: flex;
  font-family: var(--orbiva-font-body);
  font-size: var(--orbiva-font-size-14);
  gap: 8px;
  height: var(--orbiva-control-height);
  padding: 0 12px;
  width: 100%;

  &:hover {
    color: ${themeCssVariables.font.color.secondary};
  }

  &:focus-visible {
    outline: 2px solid ${themeCssVariables.font.color.primary};
    outline-offset: 2px;
  }
`;

// The product mark of the brand kit (ring and lime dot), drawn in the text colour.
const OrbivaMark = () => (
  <svg viewBox="0 0 64 64" width="30" height="30" aria-hidden="true">
    <path
      d="M51.7 28.53A20 20 0 1 1 35.47 12.3"
      fill="none"
      stroke="currentColor"
      strokeWidth="8"
      strokeLinecap="round"
    />
    <circle cx="46.85" cy="17.15" r="5" fill="var(--orbiva-lime)" />
  </svg>
);

// Expanded desktop drawer: the board's top. Otherwise Twenty's header (workspace switcher).
// The customise and collapse buttons stay, beside the brand.
export const OrbivaNavigationDrawerHeader = () => {
  const isOrbivaSidebarLayout = useIsOrbivaSidebarLayout();
  const { openRecordsSearchPage } = useOpenRecordsSearchPageInSidePanel();

  if (!isOrbivaSidebarLayout) {
    return <NavigationDrawerHeader />;
  }

  const { productName } = getOrbivaBrand();

  return (
    <StyledHeader data-orbiva-sidebar-header>
      <StyledBrandRow>
        <StyledBrand>
          <OrbivaMark />
          {/* The Orbiva wordmark is lowercase; another product name shows as configured. */}
          <span>
            {productName.toLowerCase() === 'orbiva'
              ? 'orbiva'
              : productName}
          </span>
        </StyledBrand>
        <StyledActions>
          <MediaAccessIndicator />
          <MainNavigationDrawerEditButton />
          <NavigationDrawerCollapseButton direction="left" size="sm" />
        </StyledActions>
      </StyledBrandRow>
      <OrbivaAccountCard />
      <StyledSearchButton
        type="button"
        onClick={openRecordsSearchPage}
        data-orbiva-sidebar-search
      >
        <IconSearch size={18} stroke={1.8} aria-hidden />
        Buscar em tudo
      </StyledSearchButton>
    </StyledHeader>
  );
};
