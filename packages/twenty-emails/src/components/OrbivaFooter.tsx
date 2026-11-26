import { type I18n } from '@lingui/core';
import { Container } from 'react-email';
import { Link } from 'src/components/Link';
import { ShadowText } from 'src/components/ShadowText';

const footerContainerStyle = {
  marginTop: '12px',
};

type OrbivaFooterProps = {
  i18n: I18n;
};

// Orbiva footer: the product name and, when configured, the AGPL source code link.
// Both come from the environment the server sets (ORBIVA_PRODUCT_NAME, ORBIVA_SOURCE_CODE_URL).
export const OrbivaFooter = ({ i18n }: OrbivaFooterProps) => {
  const productName = process.env.ORBIVA_PRODUCT_NAME?.trim();
  const configuredSourceCodeUrl = process.env.ORBIVA_SOURCE_CODE_URL?.trim();
  const sourceCodeUrl =
    configuredSourceCodeUrl && /^https?:\/\//i.test(configuredSourceCodeUrl)
      ? configuredSourceCodeUrl
      : undefined;

  if (!productName && !sourceCodeUrl) {
    return <></>;
  }

  return (
    <Container style={footerContainerStyle}>
      <ShadowText>
        <>
          {productName}
          {productName && sourceCodeUrl ? ' · ' : ''}
          {sourceCodeUrl ? (
            <Link href={sourceCodeUrl} value={i18n._('Source code')} />
          ) : (
            <></>
          )}
        </>
      </ShadowText>
    </Container>
  );
};
