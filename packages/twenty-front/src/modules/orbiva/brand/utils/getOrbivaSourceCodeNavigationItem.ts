import { IconCode } from 'twenty-ui/icon';

import { getOrbivaLinkUrl } from '@/orbiva/brand/utils/getOrbivaLinkUrl';
import { type SettingsNavigationItem } from '@/settings/hooks/useSettingsNavigationItems';
import { openUrlInNewTab } from '~/utils/openUrlInNewTab';

// AGPL: link to the source code of the running fork, shown only when ORBIVA_SOURCE_CODE_URL is set.
export const getOrbivaSourceCodeNavigationItem = (
  label: string,
): SettingsNavigationItem => {
  const sourceCodeUrl = getOrbivaLinkUrl('source-code', null);

  return {
    label,
    Icon: IconCode,
    isHidden: sourceCodeUrl === null,
    onClick: () => {
      if (sourceCodeUrl !== null) {
        openUrlInNewTab(sourceCodeUrl);
      }
    },
  };
};
