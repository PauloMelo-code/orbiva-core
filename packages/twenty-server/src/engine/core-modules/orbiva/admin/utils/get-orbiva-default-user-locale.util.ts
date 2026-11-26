import { type AppLocale } from 'twenty-shared/translations';
import { isValidLocale } from 'twenty-shared/utils';

import { ConfigVariables } from 'src/engine/core-modules/twenty-config/config-variables';
import { type TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';

const CONFIG_DEFAULTS = new ConfigVariables();

// An invalid configured value falls back to the documented default instead of failing creation.
export const getOrbivaDefaultUserLocale = (
  twentyConfigService: TwentyConfigService,
): AppLocale => {
  const configured =
    twentyConfigService.get('ORBIVA_DEFAULT_USER_LOCALE')?.trim() ?? null;

  return isValidLocale(configured)
    ? configured
    : (CONFIG_DEFAULTS.ORBIVA_DEFAULT_USER_LOCALE as AppLocale);
};
