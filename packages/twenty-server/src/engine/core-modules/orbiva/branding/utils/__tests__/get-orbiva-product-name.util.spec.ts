import {
  buildOrbivaTotpIssuer,
  getOrbivaProductName,
} from 'src/engine/core-modules/orbiva/branding/utils/get-orbiva-product-name.util';

describe('getOrbivaProductName', () => {
  afterEach(() => {
    delete process.env.ORBIVA_PRODUCT_NAME;
  });

  it('reads the name exported at boot', () => {
    process.env.ORBIVA_PRODUCT_NAME = ' Ótica CRM ';

    expect(getOrbivaProductName()).toBe('Ótica CRM');
  });

  it('keeps the upstream name before the brand is loaded', () => {
    expect(getOrbivaProductName()).toBe('Twenty');
  });

  it('builds the TOTP issuer from the product and workspace names', () => {
    process.env.ORBIVA_PRODUCT_NAME = 'Ótica CRM';

    expect(buildOrbivaTotpIssuer('Loja Centro')).toBe('Ótica CRM - Loja Centro');
    expect(buildOrbivaTotpIssuer(null)).toBe('Ótica CRM');
    expect(buildOrbivaTotpIssuer('')).toBe('Ótica CRM');
  });
});
