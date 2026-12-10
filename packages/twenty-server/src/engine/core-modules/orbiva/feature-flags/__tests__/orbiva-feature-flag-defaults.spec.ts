import { FeatureFlagKey } from 'twenty-shared/types';

import { type FeatureFlagEntity } from 'src/engine/core-modules/feature-flag/feature-flag.entity';
import { ORBIVA_FEATURE_FLAG_DEFAULTS } from 'src/engine/core-modules/orbiva/feature-flags/orbiva-feature-flag-defaults.const';
import { WorkspaceFeatureFlagsMapCacheService } from 'src/engine/metadata-modules/workspace-feature-flags-map-cache/workspace-feature-flags-map-cache.service';

const computeFlags = (rows: Pick<FeatureFlagEntity, 'key' | 'value'>[]) =>
  new WorkspaceFeatureFlagsMapCacheService().computeForCache({
    workspaceId: 'workspace',
    rows: { featureFlag: rows as FeatureFlagEntity[] },
  });

describe('Orbiva feature flag defaults', () => {
  it('turns the customizable sidebar on for a workspace without a row', () => {
    expect(
      computeFlags([])[FeatureFlagKey.IS_CUSTOMIZABLE_SIDEBAR_ENABLED],
    ).toBe(true);
  });

  it('keeps a workspace row that turns it off, and the defaults untouched', () => {
    const flags = computeFlags([
      { key: FeatureFlagKey.IS_CUSTOMIZABLE_SIDEBAR_ENABLED, value: false },
    ]);

    expect(flags[FeatureFlagKey.IS_CUSTOMIZABLE_SIDEBAR_ENABLED]).toBe(false);
    expect(
      ORBIVA_FEATURE_FLAG_DEFAULTS[
        FeatureFlagKey.IS_CUSTOMIZABLE_SIDEBAR_ENABLED
      ],
    ).toBe(true);
  });
});
