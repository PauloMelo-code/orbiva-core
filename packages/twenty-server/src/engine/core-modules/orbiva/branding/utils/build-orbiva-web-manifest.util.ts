import { isPlainObject } from 'twenty-shared/utils';

import {
  ORBIVA_APP_ICON_192_PATH,
  ORBIVA_APP_ICON_512_PATH,
} from 'src/engine/core-modules/orbiva/branding/orbiva-brand-assets.const';

// The upstream list (Twenty's icons in every Windows, Android and iOS size) is replaced by
// the product's. The icon keeps the symbol inside the maskable safe zone.
const ORBIVA_MANIFEST_ICONS = [
  { src: ORBIVA_APP_ICON_192_PATH, sizes: '192x192', type: 'image/png' },
  { src: ORBIVA_APP_ICON_512_PATH, sizes: '512x512', type: 'image/png' },
  {
    src: ORBIVA_APP_ICON_512_PATH,
    sizes: '512x512',
    type: 'image/png',
    purpose: 'maskable',
  },
];

// The branded copy is served from a sub-path, so relative URLs must be anchored to the root.
const toRootPath = (value: unknown): unknown =>
  typeof value === 'string' && !/^([a-z][a-z0-9+.-]*:|\/)/i.test(value)
    ? `/${value.replace(/^\.\/?/, '')}`
    : value;

export const buildOrbivaWebManifest = (
  template: string,
  productName: string,
): Record<string, unknown> | null => {
  let manifest: unknown;

  try {
    manifest = JSON.parse(template);
  } catch {
    return null;
  }

  if (!isPlainObject(manifest)) {
    return null;
  }

  return {
    ...manifest,
    name: productName,
    short_name: productName,
    start_url: toRootPath(manifest.start_url),
    icons: ORBIVA_MANIFEST_ICONS,
  };
};
