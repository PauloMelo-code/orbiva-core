import { ORBIVA_SETTINGS_SECTION_UNIVERSAL_IDENTIFIER } from '@/orbiva/sidebar/constants/OrbivaNavigationIdentifiers';
import { useIsOrbivaSidebarLayout } from '@/orbiva/sidebar/hooks/useIsOrbivaSidebarLayout';

// Sections drawn in the sidebar list. With the board's sidebar the Orbiva Configurações
// section is the footer link instead (OrbivaNavigationDrawerFooter); collapsed, on mobile and
// in the sidebar editor it is still listed, so its pages stay reachable everywhere.
export const useIsOrbivaListedNavigationSection = () => {
  const isOrbivaSidebarLayout = useIsOrbivaSidebarLayout();

  return (section: { universalIdentifier?: string | null }) =>
    !isOrbivaSidebarLayout ||
    section.universalIdentifier !== ORBIVA_SETTINGS_SECTION_UNIVERSAL_IDENTIFIER;
};
