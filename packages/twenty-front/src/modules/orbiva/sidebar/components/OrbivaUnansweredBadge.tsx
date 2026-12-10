import { styled } from '@linaria/react';
import { VisuallyHidden } from 'twenty-ui/primitives/accessibility';

import { ORBIVA_CONVERSATIONS_NAVIGATION_ITEM_UNIVERSAL_IDENTIFIER } from '@/orbiva/sidebar/constants/OrbivaNavigationIdentifiers';
import { useOrbivaUnansweredCount } from '@/orbiva/sidebar/hooks/useOrbivaUnansweredCount';

// Board (Main.dc.html): lime pill, 22px, 12/700 dark text (15:1), right of the row.
const StyledBadge = styled.span`
  align-items: center;
  background: var(--orbiva-lime);
  border-radius: var(--orbiva-radius-pill);
  box-sizing: border-box;
  color: var(--orbiva-on-lime);
  display: flex;
  font-size: var(--orbiva-font-size-12);
  font-weight: 700;
  height: 22px;
  justify-content: center;
  margin-right: 4px;
  min-width: 22px;
  padding: 0 6px;
`;

const MAX_DISPLAYED_COUNT = 99;

export const OrbivaUnansweredBadge = () => {
  const count = useOrbivaUnansweredCount();

  if (count === null || count <= 0) {
    return null;
  }

  return (
    <StyledBadge data-orbiva-unanswered-badge>
      <span aria-hidden="true">
        {count > MAX_DISPLAYED_COUNT ? `${MAX_DISPLAYED_COUNT}+` : count}
      </span>
      <VisuallyHidden>{`, ${count} aguardando resposta`}</VisuallyHidden>
    </StyledBadge>
  );
};

// trailingIcon of a page-layout navigation item: the badge only on Conversas.
export const getOrbivaNavigationItemTrailing = (item: {
  universalIdentifier?: string | null;
}) =>
  item.universalIdentifier ===
  ORBIVA_CONVERSATIONS_NAVIGATION_ITEM_UNIVERSAL_IDENTIFIER ? (
    <OrbivaUnansweredBadge />
  ) : undefined;
