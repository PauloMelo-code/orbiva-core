import { isPlainObject } from 'twenty-shared/utils';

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
    ...(Array.isArray(manifest.icons)
      ? {
          icons: manifest.icons.map((icon: unknown) =>
            isPlainObject(icon) ? { ...icon, src: toRootPath(icon.src) } : icon,
          ),
        }
      : {}),
  };
};
