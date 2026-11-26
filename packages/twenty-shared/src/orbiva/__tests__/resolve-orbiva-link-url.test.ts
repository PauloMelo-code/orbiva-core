import { parseOrbivaBrand, resolveOrbivaLinkUrl } from '../index';

const BRAND = parseOrbivaBrand(
  JSON.stringify({
    productName: 'Ótica CRM',
    termsUrl: 'https://agency.test/terms',
    sourceCodeUrl: 'https://github.com/agency/orbiva-core',
  }),
);

describe('resolveOrbivaLinkUrl', () => {
  it('keeps the upstream url when there is no brand block', () => {
    expect(
      resolveOrbivaLinkUrl(null, 'terms', 'https://twenty.com/terms'),
    ).toBe('https://twenty.com/terms');
  });

  it('uses the configured url when the brand defines it', () => {
    expect(
      resolveOrbivaLinkUrl(BRAND, 'terms', 'https://twenty.com/terms'),
    ).toBe('https://agency.test/terms');
    expect(resolveOrbivaLinkUrl(BRAND, 'source-code', null)).toBe(
      'https://github.com/agency/orbiva-core',
    );
  });

  it('hides the link instead of pointing to Twenty when the brand leaves it unset', () => {
    expect(
      resolveOrbivaLinkUrl(
        BRAND,
        'privacy-policy',
        'https://twenty.com/privacy-policy',
      ),
    ).toBeNull();
    expect(
      resolveOrbivaLinkUrl(BRAND, 'docs', 'https://docs.twenty.com/'),
    ).toBeNull();
  });
});
