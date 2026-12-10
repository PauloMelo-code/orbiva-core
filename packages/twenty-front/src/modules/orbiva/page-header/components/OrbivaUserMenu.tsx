import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { SettingsPath } from 'twenty-shared/types';
import { isNonEmptyString } from '@sniptt/guards';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconLogout, IconUser } from 'twenty-ui/icon';
import { MOBILE_VIEWPORT } from 'twenty-ui/theme';

import { useAuth } from '@/auth/hooks/useAuth';
import { OrbivaPendingBell } from '@/orbiva/page-header/components/OrbivaPendingBell';
import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useNavigateSettings } from '~/hooks/useNavigateSettings';
import { getAbsoluteImageUrl } from '~/utils/image/getAbsoluteImageUrl';

const ORBIVA_USER_MENU_DROPDOWN_ID = 'orbiva-user-menu';

// Board avatar (Main.dc.html): 44px circle, initials 14/700 in the accent on its soft tint
// (5.3:1 light, 6.0:1 dark). Phones keep Twenty's own navigation for the account.
const StyledAvatarButton = styled.button`
  align-items: center;
  background: var(--orbiva-primary-soft);
  border: 0;
  border-radius: var(--orbiva-radius-pill);
  color: var(--orbiva-primary-text);
  cursor: pointer;
  display: flex;
  flex: none;
  font-family: var(--orbiva-font-body);
  font-size: var(--orbiva-font-size-14);
  font-weight: 700;
  height: 44px;
  justify-content: center;
  overflow: hidden;
  padding: 0;
  width: 44px;

  &:focus-visible {
    outline: 2px solid var(--orbiva-primary);
    outline-offset: 2px;
  }

  & img {
    height: 100%;
    object-fit: cover;
    width: 100%;
  }

  @media (max-width: ${MOBILE_VIEWPORT}px) {
    display: none;
  }
`;

const getInitials = (firstName: string, lastName: string) =>
  `${firstName.trim().charAt(0)}${lastName.trim().charAt(0)}`.toUpperCase() ||
  '?';

// "Minha conta": the signed-in person's profile and log out, after the pending bell as on the
// board.
export const OrbivaUserMenu = () => {
  const { t } = useLingui();
  const currentWorkspaceMember = useAtomStateValue(currentWorkspaceMemberState);
  const navigateSettings = useNavigateSettings();
  const { signOut } = useAuth();

  const firstName = currentWorkspaceMember?.name?.firstName ?? '';
  const lastName = currentWorkspaceMember?.name?.lastName ?? '';
  const avatarUrl = currentWorkspaceMember?.avatarUrl;

  return (
    <>
    <OrbivaPendingBell />
    <DropdownRoot dropdownId={ORBIVA_USER_MENU_DROPDOWN_ID} type="menu">
      <Dropdown.Trigger
        render={
          <StyledAvatarButton
            type="button"
            aria-label={
              firstName.trim() === '' ? 'Minha conta' : `Minha conta, ${firstName}`
            }
            data-orbiva-user-menu
          />
        }
      >
        {isNonEmptyString(avatarUrl) ? (
          <img src={getAbsoluteImageUrl(avatarUrl)} alt="" />
        ) : (
          <span aria-hidden="true">{getInitials(firstName, lastName)}</span>
        )}
      </Dropdown.Trigger>
      <DropdownContent side="bottom" align="end" sideOffset={6}>
        <Dropdown.Section>
          <Dropdown.ActionItem
            startIcon={<IconUser />}
            onClick={() => navigateSettings(SettingsPath.ProfilePage)}
          >
            {t`Profile`}
          </Dropdown.ActionItem>
          <Dropdown.ActionItem startIcon={<IconLogout />} onClick={signOut}>
            {t`Log out`}
          </Dropdown.ActionItem>
        </Dropdown.Section>
      </DropdownContent>
    </DropdownRoot>
    </>
  );
};
