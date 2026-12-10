import { styled } from '@linaria/react';

// Line under the page title (board headers): Inter 14 in the muted tone, 5.2:1 on the white
// header (6.4:1 dark). OrbivaPageHeader stacks it under the title and hides it on phones.
const StyledSubtitle = styled.span`
  color: var(--orbiva-muted);
  font-family: var(--orbiva-font-body);
  font-size: var(--orbiva-font-size-14);
  font-weight: 400;
  letter-spacing: normal;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const OrbivaPageHeaderSubtitle = ({
  text,
}: {
  text: string | null | undefined;
}) =>
  text === null || text === undefined || text === '' ? null : (
    <StyledSubtitle data-orbiva-page-subtitle>{text}</StyledSubtitle>
  );
