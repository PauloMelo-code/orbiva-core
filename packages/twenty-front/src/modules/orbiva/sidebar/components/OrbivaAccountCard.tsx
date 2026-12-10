import { styled } from '@linaria/react';
import { Dropdown } from 'twenty-ui/components/navigation';
import { Avatar } from 'twenty-ui/primitives/data-display';
import { themeCssVariables } from 'twenty-ui/theme';

import { currentWorkspaceState } from '@/auth/states/currentWorkspaceState';
import { MultiWorkspaceDropdownDefaultComponents } from '@/navigation/components/MultiWorkspaceDropdown/internal/MultiWorkspaceDropdownDefaultComponents';
import { MultiWorkspaceDropdownOpenRecordInComponents } from '@/navigation/components/MultiWorkspaceDropdown/internal/MultiWorkspaceDropdownOpenRecordInComponents';
import { MultiWorkspaceDropdownThemesComponents } from '@/navigation/components/MultiWorkspaceDropdown/internal/MultiWorkspaceDropdownThemesComponents';
import { MultiWorkspaceDropdownWorkspacesListComponents } from '@/navigation/components/MultiWorkspaceDropdown/internal/MultiWorkspaceDropdownWorkspacesListComponents';
import { MULTI_WORKSPACE_DROPDOWN_ID } from '@/navigation/constants/MultiWorkspaceDropdownId';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { DEFAULT_WORKSPACE_LOGO } from '@/ui/navigation/navigation-drawer/constants/DefaultWorkspaceLogo';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { getWorkspaceAvatarColorSeed } from '@/workspace/utils/getWorkspaceAvatarColorSeed';
import { getAbsoluteImageUrl } from '~/utils/image/getAbsoluteImageUrl';

// Board account card (Main.dc.html): 52px, 12px corners, sidebar line border, 30px square
// logo, name 14/600 over "Trocar de conta" 12px. It opens the same menu as Twenty's workspace
// switcher (other workspaces, theme, open records in, log out).
const StyledCard = styled.button`
  align-items: center;
  background: transparent;
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: 12px;
  box-sizing: border-box;
  color: ${themeCssVariables.font.color.primary};
  cursor: pointer;
  display: flex;
  font-family: var(--orbiva-font-body);
  gap: 10px;
  height: 52px;
  padding: 0 12px;
  text-align: left;
  width: 100%;

  &:hover,
  &[data-popup-open] {
    background: ${themeCssVariables.background.transparent.light};
  }

  &:focus-visible {
    outline: 2px solid ${themeCssVariables.font.color.primary};
    outline-offset: 2px;
  }

  & [data-shape='square'] {
    border-radius: 8px;
    flex: none;
    height: 30px;
    width: 30px;
  }
`;

const StyledText = styled.span`
  display: flex;
  flex-direction: column;
  min-width: 0;
`;

const StyledName = styled.span`
  font-size: var(--orbiva-font-size-14);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const StyledHint = styled.span`
  color: var(--orbiva-sidebar-label);
  font-size: var(--orbiva-font-size-12);
`;

export const OrbivaAccountCard = () => {
  const currentWorkspace = useAtomStateValue(currentWorkspaceState);
  const name = currentWorkspace?.displayName ?? '';

  return (
    <DropdownRoot dropdownId={MULTI_WORKSPACE_DROPDOWN_ID} type="menu">
      <Dropdown.Trigger
        render={<StyledCard type="button" data-orbiva-account-card />}
      >
        <Avatar
          imageProps={{ alt: '' }}
          name={name}
          size="lg"
          shape="square"
          colorSeed={getWorkspaceAvatarColorSeed(currentWorkspace?.displayName)}
          src={getAbsoluteImageUrl(
            currentWorkspace?.logo ?? DEFAULT_WORKSPACE_LOGO,
          )}
        />
        <StyledText>
          <StyledName>{name}</StyledName>
          <StyledHint>Trocar de conta</StyledHint>
        </StyledText>
      </Dropdown.Trigger>
      <DropdownContent side="bottom" align="start" sideOffset={4}>
        <Dropdown.Page id="root">
          <MultiWorkspaceDropdownDefaultComponents />
        </Dropdown.Page>
        <Dropdown.Page id="themes" type="picker">
          <MultiWorkspaceDropdownThemesComponents />
        </Dropdown.Page>
        <Dropdown.Page id="open-record-in" type="picker">
          <MultiWorkspaceDropdownOpenRecordInComponents />
        </Dropdown.Page>
        <Dropdown.Page id="workspaces-list" type="picker">
          <MultiWorkspaceDropdownWorkspacesListComponents />
        </Dropdown.Page>
      </DropdownContent>
    </DropdownRoot>
  );
};
