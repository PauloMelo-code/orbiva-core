import { FeatureFlagKey } from 'twenty-shared/types';

import { type FeatureFlagMap } from 'src/engine/core-modules/feature-flag/interfaces/feature-flag-map.interface';

// Flags on for every workspace, new and existing, unless the workspace has a row that turns
// them off (admin panel). Applied when the workspace feature flag cache is computed.
export const ORBIVA_FEATURE_FLAG_DEFAULTS = {
  // Sidebar sections (Dia a dia, Crescer, Configurações). Not an Enterprise feature.
  [FeatureFlagKey.IS_CUSTOMIZABLE_SIDEBAR_ENABLED]: true,
} as FeatureFlagMap;
