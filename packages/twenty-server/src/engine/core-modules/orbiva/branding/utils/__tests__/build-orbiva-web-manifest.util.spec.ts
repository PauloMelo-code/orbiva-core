import { buildOrbivaWebManifest } from 'src/engine/core-modules/orbiva/branding/utils/build-orbiva-web-manifest.util';

// Shape of packages/twenty-front/public/manifest.json at v2.63.0.
const TEMPLATE = JSON.stringify({
  short_name: 'Twenty',
  name: 'Twenty',
  start_url: '.',
  display: 'standalone',
  theme_color: '#000000',
  icons: [
    { src: 'images/icons/android/android-launchericon-192-192.png', sizes: '192x192' },
    { src: '/images/icons/ios/512.png', sizes: '512x512' },
    { src: 'https://cdn.example.com/1024.png', sizes: '1024x1024', purpose: 'maskable' },
  ],
});

describe('buildOrbivaWebManifest', () => {
  it('names the app after the product and keeps the other fields', () => {
    expect(buildOrbivaWebManifest(TEMPLATE, 'Ótica CRM')).toMatchObject({
      name: 'Ótica CRM',
      short_name: 'Ótica CRM',
      display: 'standalone',
      theme_color: '#000000',
    });
  });

  it('anchors relative urls to the root, since the copy is served from a sub-path', () => {
    const manifest = buildOrbivaWebManifest(TEMPLATE, 'Ótica CRM');

    expect(manifest?.start_url).toBe('/');
    expect(manifest?.icons).toEqual([
      { src: '/images/icons/android/android-launchericon-192-192.png', sizes: '192x192' },
      { src: '/images/icons/ios/512.png', sizes: '512x512' },
      { src: 'https://cdn.example.com/1024.png', sizes: '1024x1024', purpose: 'maskable' },
    ]);
  });

  it('returns null for a file that is not a json object', () => {
    expect(buildOrbivaWebManifest('not json', 'Ótica CRM')).toBeNull();
    expect(buildOrbivaWebManifest('[]', 'Ótica CRM')).toBeNull();
  });
});
