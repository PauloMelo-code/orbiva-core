import { parseOrbivaBrand } from '../index';

const DEFAULT_BRAND = {
  productName: 'Twenty',
  description: '',
  sourceCodeUrl: null,
  docsUrl: null,
  termsUrl: null,
  privacyUrl: null,
  supportUrl: null,
};

describe('parseOrbivaBrand', () => {
  it('reads the block injected by the server', () => {
    const brand = {
      productName: 'Ótica CRM',
      description: 'CRM',
      sourceCodeUrl: 'https://github.com/agency/orbiva-core',
      docsUrl: 'https://docs.agency.test',
      termsUrl: null,
      privacyUrl: 'http://agency.test/privacy',
      supportUrl: null,
    };

    expect(parseOrbivaBrand(JSON.stringify(brand))).toEqual(brand);
  });

  it.each([null, undefined, '', 'not json', '[]', '{"productName":42}'])(
    'falls back to the upstream defaults for %p',
    (text) => {
      expect(parseOrbivaBrand(text)).toEqual(DEFAULT_BRAND);
    },
  );

  it('drops links that are not http or https and blank names', () => {
    expect(
      parseOrbivaBrand(
        JSON.stringify({
          productName: '  ',
          description: 'CRM',
          sourceCodeUrl: 'javascript:alert(1)',
          docsUrl: '//evil.test',
          termsUrl: 42,
        }),
      ),
    ).toEqual({ ...DEFAULT_BRAND, description: 'CRM' });
  });
});
