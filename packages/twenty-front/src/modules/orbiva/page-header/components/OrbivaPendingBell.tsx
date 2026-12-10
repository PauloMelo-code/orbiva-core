import { styled } from '@linaria/react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SESSION_COOKIE_OPT_IN_HEADER_NAME } from 'twenty-shared/constants';
import { isDefined } from 'twenty-shared/utils';
import { IconBell } from 'twenty-ui/icon';

import { navigationMenuItemsSelector } from '@/navigation-menu-item/common/states/navigationMenuItemsSelector';
import { getPageLayoutNavigationMenuItemComputedLink } from '@/navigation-menu-item/display/page-layout/utils/getPageLayoutNavigationMenuItemComputedLink';
import { ORBIVA_MY_PENDING_NAVIGATION_ITEM_UNIVERSAL_IDENTIFIER } from '@/orbiva/sidebar/constants/OrbivaNavigationIdentifiers';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { REACT_APP_SERVER_BASE_URL } from '~/config';

// Board "Avisos" button (44x44, design border), here the owner's counter and shortcut to
// Minhas pendências: the orbiva-base route `pending` gives the count of the signed-in user's
// pending items. The count shows as an accent pill (white on the accent, 6.2:1).
const StyledBell = styled(Link)`
  align-items: center;
  background: var(--orbiva-surface);
  border: 1px solid var(--orbiva-border);
  border-radius: var(--orbiva-radius-control);
  box-sizing: border-box;
  color: var(--orbiva-text2);
  display: flex;
  flex: none;
  height: 44px;
  justify-content: center;
  order: 2;
  position: relative;
  width: 44px;

  &:hover {
    border-color: var(--orbiva-input-border);
  }

  &:focus-visible {
    outline: 2px solid var(--orbiva-primary);
    outline-offset: 2px;
  }
`;

const StyledCount = styled.span`
  align-items: center;
  background: var(--orbiva-primary);
  border-radius: var(--orbiva-radius-pill);
  box-sizing: border-box;
  color: var(--orbiva-on-primary);
  display: flex;
  font-family: var(--orbiva-font-body);
  font-size: 11px;
  font-weight: 700;
  height: 18px;
  justify-content: center;
  min-width: 18px;
  padding: 0 5px;
  position: absolute;
  right: -6px;
  top: -6px;
`;

const PENDING_ROUTE = `${REACT_APP_SERVER_BASE_URL}/s/orbiva-base/pending`;
// ponytail: polls every minute and on page change; a push would need the app to publish events.
const POLL_INTERVAL_MS = 60_000;
const MAX_DISPLAYED_COUNT = 99;

// Hidden when orbiva-base or its route is missing, when the route says the count is not
// available to this user, or when Minhas pendências is not in the sidebar.
export const OrbivaPendingBell = () => {
  const location = useLocation();
  const navigationMenuItems = useAtomStateValue(navigationMenuItemsSelector);
  const [count, setCount] = useState<number | null>(null);

  const pendingItem = navigationMenuItems.find(
    (item) =>
      item.universalIdentifier ===
      ORBIVA_MY_PENDING_NAVIGATION_ITEM_UNIVERSAL_IDENTIFIER,
  );
  const link = isDefined(pendingItem)
    ? getPageLayoutNavigationMenuItemComputedLink(pendingItem)
    : '';

  useEffect(() => {
    if (link === '') {
      return;
    }

    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(PENDING_ROUTE, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'content-type': 'application/json',
            [SESSION_COOKIE_OPT_IN_HEADER_NAME]: '1',
          },
          body: '{}',
          signal: controller.signal,
        });
        const answer: unknown = response.ok ? await response.json() : null;
        const value = answer as { available?: unknown; count?: unknown } | null;

        setCount(
          value?.available === true && typeof value.count === 'number'
            ? value.count
            : null,
        );
      } catch {
        if (!controller.signal.aborted) {
          setCount(null);
        }
      }
    };

    void load();
    const timer = window.setInterval(() => void load(), POLL_INTERVAL_MS);

    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [link, location.pathname]);

  if (link === '' || count === null) {
    return null;
  }

  return (
    <StyledBell
      to={link}
      aria-label={`Minhas pendências: ${count}`}
      title={`Minhas pendências: ${count}`}
      data-orbiva-pending-bell
    >
      <IconBell size={20} stroke={1.8} aria-hidden />
      {count > 0 && (
        <StyledCount aria-hidden="true">
          {count > MAX_DISPLAYED_COUNT ? `${MAX_DISPLAYED_COUNT}+` : count}
        </StyledCount>
      )}
    </StyledBell>
  );
};
