import { styled } from '@linaria/react';
import { type ReactNode } from 'react';
import { MOBILE_VIEWPORT } from 'twenty-ui/theme';

// Wraps a PageCardHeader (object index pages and standalone app pages) without adding a box.
// The selectors follow PageCardHeader's markup: header > left block > title block (the last
// child of the left block when the title is not centred), whose leading svg is the page icon.
// If upstream changes that markup the header falls back to Twenty's 48px bar.
// Approved board (Orbiva docs/fase-1/desenhos/Main.dc.html): 84px white header, padding
// 20/28, bottom border, title Sora 24/600 with -0.02em, no icon.
const StyledOrbivaPageHeader = styled.div`
  display: contents;

  & > div {
    background: var(--orbiva-surface);
    border-bottom-color: var(--orbiva-border);
    min-height: 84px;
    padding: 20px 28px;
  }

  & > div > div:first-child > div:last-child {
    color: var(--orbiva-ink);
    font-family: var(--orbiva-font-display);
    font-size: var(--orbiva-font-size-24);
    font-weight: 600;
    letter-spacing: -0.02em;
  }

  & > div > div:first-child > div:last-child > svg:first-child {
    display: none;
  }

  @media (max-width: ${MOBILE_VIEWPORT}px) {
    & > div {
      min-height: 64px;
      padding: 12px 16px;
    }

    & > div > div:first-child > div:last-child {
      font-size: 20px;
    }
  }
`;

type OrbivaPageHeaderProps = {
  children: ReactNode;
};

export const OrbivaPageHeader = ({ children }: OrbivaPageHeaderProps) => (
  <StyledOrbivaPageHeader data-orbiva-page-header>
    {children}
  </StyledOrbivaPageHeader>
);
