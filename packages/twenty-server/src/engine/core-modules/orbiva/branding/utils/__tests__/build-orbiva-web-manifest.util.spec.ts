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

  it('anchors a relative start url to the root, since the copy is served from a sub-path', () => {
    expect(buildOrbivaWebManifest(TEMPLATE, 'Ótica CRM')?.start_url).toBe('/');
  });

  it('replaces the upstream icons with the product icons', () => {
    expect(buildOrbivaWebManifest(TEMPLATE, 'Ótica CRM')?.icons).toEqual([
      { src: '/images/orbiva/app-icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/images/orbiva/app-icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/images/orbiva/app-icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ]);
  });

  it('returns null for a file that is not a json object', () => {
    expect(buildOrbivaWebManifest('not json', 'Ótica CRM')).toBeNull();
    expect(buildOrbivaWebManifest('[]', 'Ótica CRM')).toBeNull();
  });
});
