import { styled } from '@linaria/react';
import { Trans } from '@lingui/react/macro';
import { Fragment, type ReactNode } from 'react';

import { getOrbivaLinkUrl } from '@/orbiva/brand/utils/getOrbivaLinkUrl';
import { themeCssVariables } from 'twenty-ui/theme';

const StyledLinksContainer = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.tertiary};
  display: flex;
  flex-wrap: nowrap;
  font-size: ${themeCssVariables.font.size.sm};
  gap: ${themeCssVariables.spacing[2]};
  justify-content: center;
  max-width: 100%;
  white-space: nowrap;

  & > a,
  & > button {
    background: none;
    border: none;
    color: ${themeCssVariables.font.color.tertiary};
    cursor: pointer;
    font: inherit;
    padding: 0;
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }
`;

type OrbivaFooterNoteProps = {
  onBypass: (() => void) | null;
};

// Branded login footer: only the links configured for this deployment, never twenty.com.
export const OrbivaFooterNote = ({ onBypass }: OrbivaFooterNoteProps) => {
  const privacyUrl = getOrbivaLinkUrl('privacy-policy', null);
  const termsUrl = getOrbivaLinkUrl('terms', null);

  const entries: ReactNode[] = [];

  if (onBypass !== null) {
    entries.push(
      <button type="button" onClick={onBypass}>
        <Trans>Bypass SSO</Trans>
      </button>,
    );
  }

  if (privacyUrl !== null) {
    entries.push(
      <a href={privacyUrl} target="_blank" rel="noopener noreferrer">
        <Trans>Privacy Policy</Trans>
      </a>,
    );
  }

  if (termsUrl !== null) {
    entries.push(
      <a href={termsUrl} target="_blank" rel="noopener noreferrer">
        <Trans>Terms of Service</Trans>
      </a>,
    );
  }

  if (entries.length === 0) {
    return null;
  }

  return (
    <StyledLinksContainer>
      {entries.map((entry, index) => (
        <Fragment key={index}>
          {index > 0 && <span>•</span>}
          {entry}
        </Fragment>
      ))}
    </StyledLinksContainer>
  );
};
