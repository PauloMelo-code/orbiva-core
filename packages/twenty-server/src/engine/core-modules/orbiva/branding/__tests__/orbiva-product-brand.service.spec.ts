import { Test } from '@nestjs/testing';

import { OrbivaProductBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-product-brand.service';
import { ConfigVariables } from 'src/engine/core-modules/twenty-config/config-variables';
import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';

describe('OrbivaProductBrandService', () => {
  let config: Partial<Record<keyof ConfigVariables, unknown>>;
  let service: OrbivaProductBrandService;

  beforeEach(async () => {
    config = {};

    const testingModule = await Test.createTestingModule({
      providers: [
        OrbivaProductBrandService,
        {
          provide: TwentyConfigService,
          useValue: { get: (key: keyof ConfigVariables) => config[key] },
        },
      ],
    }).compile();

    service = testingModule.get(OrbivaProductBrandService);
  });

  it('falls back to the config default name when the variable is empty', () => {
    config.ORBIVA_PRODUCT_NAME = '   ';

    expect(service.get().productName).toBe(
      new ConfigVariables().ORBIVA_PRODUCT_NAME,
    );
  });

  it('trims the product name and the description', () => {
    config.ORBIVA_PRODUCT_NAME = '  Ótica CRM ';
    config.ORBIVA_PRODUCT_DESCRIPTION = ' Sales CRM ';

    expect(service.get()).toMatchObject({
      productName: 'Ótica CRM',
      description: 'Sales CRM',
    });
  });

  it('drops urls that are not http or https', () => {
    config.ORBIVA_SOURCE_CODE_URL = 'javascript:alert(1)';
    config.ORBIVA_DOCS_URL = 'data:text/html,<b>x</b>';
    config.ORBIVA_TERMS_URL = '//evil.test/terms';

    expect(service.get()).toMatchObject({
      sourceCodeUrl: null,
      docsUrl: null,
      termsUrl: null,
    });
  });

  it('exports the resolved product name to the environment for twenty-shared and emails', async () => {
    config.ORBIVA_PRODUCT_NAME = ' Ótica CRM ';

    await Test.createTestingModule({
      providers: [
        OrbivaProductBrandService,
        {
          provide: TwentyConfigService,
          useValue: { get: (key: keyof ConfigVariables) => config[key] },
        },
      ],
    }).compile();

    expect(process.env.ORBIVA_PRODUCT_NAME).toBe('Ótica CRM');
  });

  it('keeps valid https and http urls and returns null for unset ones', () => {
    config.ORBIVA_SOURCE_CODE_URL = 'https://github.com/agency/orbiva-core';
    config.ORBIVA_PRIVACY_URL = ' http://agency.test/privacy ';

    expect(service.get()).toEqual({
      productName: new ConfigVariables().ORBIVA_PRODUCT_NAME,
      description: new ConfigVariables().ORBIVA_PRODUCT_DESCRIPTION,
      sourceCodeUrl: 'https://github.com/agency/orbiva-core',
      docsUrl: null,
      termsUrl: null,
      privacyUrl: 'http://agency.test/privacy',
      supportUrl: null,
    });
  });
});
