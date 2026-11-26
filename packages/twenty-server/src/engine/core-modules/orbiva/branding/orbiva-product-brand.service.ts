import { Injectable } from '@nestjs/common';

import { isNonEmptyString } from '@sniptt/guards';

import { ConfigVariables } from 'src/engine/core-modules/twenty-config/config-variables';
import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';

export type OrbivaProductBrand = {
  productName: string;
  description: string;
  sourceCodeUrl: string | null;
  docsUrl: string | null;
  termsUrl: string | null;
  privacyUrl: string | null;
  supportUrl: string | null;
};

const CONFIG_DEFAULTS = new ConfigVariables();

const toTrimmedOrNull = (value: unknown): string | null =>
  isNonEmptyString(value) && value.trim().length > 0 ? value.trim() : null;

// Only absolute http(s) URLs: anything else (javascript:, data:, relative) could run or mislead in a link.
const toHttpUrlOrNull = (value: unknown): string | null => {
  const trimmed = toTrimmedOrNull(value);

  if (trimmed === null || !/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  return URL.canParse(trimmed) ? trimmed : null;
};

@Injectable()
export class OrbivaProductBrandService {
  constructor(private readonly twentyConfigService: TwentyConfigService) {
    // twenty-shared i18n and twenty-emails read the name from the environment, not from config.
    // Set in the constructor so it is there before any onModuleInit loads the catalogs.
    process.env.ORBIVA_PRODUCT_NAME = this.get().productName;
  }

  get(): OrbivaProductBrand {
    return {
      productName:
        toTrimmedOrNull(this.twentyConfigService.get('ORBIVA_PRODUCT_NAME')) ??
        CONFIG_DEFAULTS.ORBIVA_PRODUCT_NAME,
      description:
        toTrimmedOrNull(
          this.twentyConfigService.get('ORBIVA_PRODUCT_DESCRIPTION'),
        ) ?? CONFIG_DEFAULTS.ORBIVA_PRODUCT_DESCRIPTION,
      sourceCodeUrl: toHttpUrlOrNull(
        this.twentyConfigService.get('ORBIVA_SOURCE_CODE_URL'),
      ),
      docsUrl: toHttpUrlOrNull(this.twentyConfigService.get('ORBIVA_DOCS_URL')),
      termsUrl: toHttpUrlOrNull(
        this.twentyConfigService.get('ORBIVA_TERMS_URL'),
      ),
      privacyUrl: toHttpUrlOrNull(
        this.twentyConfigService.get('ORBIVA_PRIVACY_URL'),
      ),
      supportUrl: toHttpUrlOrNull(
        this.twentyConfigService.get('ORBIVA_SUPPORT_URL'),
      ),
    };
  }
}
