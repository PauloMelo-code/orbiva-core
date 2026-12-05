import { renderFrontendHtml } from 'src/engine/core-modules/frontend/utils/render-frontend-html.util';
import { type OrbivaProductBrand } from 'src/engine/core-modules/orbiva/branding/orbiva-product-brand.service';
import { type OrbivaWorkspaceBrand } from 'src/engine/core-modules/orbiva/branding/orbiva-workspace-brand.service';
import { applyOrbivaBrandToHtml } from 'src/engine/core-modules/orbiva/branding/utils/apply-orbiva-brand-to-html.util';

// Shape of packages/twenty-front/index.html at v2.63.0.
const TEMPLATE = `<!doctype html>
<html lang="en" translate="no" class="light">
  <head>
    <meta charset="UTF-8" />

    <link
      rel="icon"
      type="image/x-icon"
      href="/images/icons/android/android-launchericon-48-48.png"
      data-rh="true"
    />
    <link rel="apple-touch-icon" href="/images/icons/ios/192.png" />
    <link rel="manifest" href="/manifest.json" crossorigin="use-credentials" />
    <meta name="theme-color" content="#000000" />
    <meta name="description" content="A modern open-source CRM" />
    <meta
      property="og:image"
      content="https://raw.githubusercontent.com/twentyhq/twenty/main/docs/static/img/social-card.png"
    />
    <meta property="og:description" content="A modern open-source CRM" />
    <meta property="og:title" content="Twenty" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta
      name="twitter:image"
      content="https://raw.githubusercontent.com/twentyhq/twenty/main/docs/static/img/social-card.png"
    />
    <meta name="twitter:description" content="A modern open-source CRM" />
    <meta name="twitter:title" content="Twenty" />
    <title>Twenty</title>
    <!-- BEGIN: Twenty Config -->
    <script id="twenty-env-config">
      window._env_ = {};
    </script>
    <!-- END: Twenty Config -->
  </head>
  <body><div id="root"></div></body>
</html>`;

const PRODUCT: OrbivaProductBrand = {
  productName: 'Ótica CRM',
  description: 'Sales & service',
  sourceCodeUrl: 'https://github.com/agency/orbiva-core',
  docsUrl: null,
  termsUrl: null,
  privacyUrl: null,
  supportUrl: null,
};

const EMPTY_BRAND: OrbivaWorkspaceBrand = {
  accentColor: null,
  emailSenderName: null,
  emailReplyTo: null,
};

const getBrandJson = (html: string) =>
  JSON.parse(
    html.match(
      /<script id="orbiva-brand" type="application\/json">(.*?)<\/script>/s,
    )?.[1] ?? 'null',
  );

const getMetaContent = (html: string, key: string) =>
  html.match(
    new RegExp(`<meta[^>]*(?:name|property)="${key}"[^>]*content="([^"]*)"`),
  )?.[1];

describe('applyOrbivaBrandToHtml', () => {
  it('replaces the title and social titles with the product name', () => {
    const html = applyOrbivaBrandToHtml(TEMPLATE, {
      product: PRODUCT,
      workspace: null,
    });

    expect(html).toContain('<title>Ótica CRM</title>');
    expect(getMetaContent(html, 'og:title')).toBe('Ótica CRM');
    expect(getMetaContent(html, 'twitter:title')).toBe('Ótica CRM');
    expect(getMetaContent(html, 'description')).toBe('Sales &amp; service');
    expect(getMetaContent(html, 'og:description')).toBe('Sales &amp; service');
    expect(getMetaContent(html, 'twitter:description')).toBe(
      'Sales &amp; service',
    );
    expect(html).not.toMatch(/content="Twenty"|<title>Twenty/);
  });

  it('escapes a product name containing </title><script> so no tag is opened', () => {
    const html = applyOrbivaBrandToHtml(TEMPLATE, {
      product: {
        ...PRODUCT,
        productName: '</title><script>alert(1)</script>"&\'',
        description: '"><script>alert(2)</script>',
      },
      workspace: null,
    });

    expect(html).toContain(
      '<title>&lt;/title&gt;&lt;script&gt;alert(1)&lt;/script&gt;&quot;&amp;&#39;</title>',
    );
    expect(html).not.toContain('<script>alert');
    expect(getMetaContent(html, 'og:description')).toBe(
      '&quot;&gt;&lt;script&gt;alert(2)&lt;/script&gt;',
    );
  });

  it('serialises the brand json so that </script> inside a value cannot close the block', () => {
    const productName = '</script><script>alert(1)</script><!--   ';
    const html = applyOrbivaBrandToHtml(TEMPLATE, {
      product: { ...PRODUCT, productName },
      workspace: null,
    });
    const block = html.match(
      /<script id="orbiva-brand" type="application\/json">(.*?)<\/script>/s,
    )?.[1];

    expect(block).not.toMatch(new RegExp('[<>\\u2028\\u2029]'));
    expect(getBrandJson(html)).toEqual({
      productName,
      description: PRODUCT.description,
      sourceCodeUrl: PRODUCT.sourceCodeUrl,
      docsUrl: null,
      termsUrl: null,
      privacyUrl: null,
      supportUrl: null,
    });
  });

  it('removes social images hosted by twentyhq', () => {
    const html = applyOrbivaBrandToHtml(TEMPLATE, {
      product: PRODUCT,
      workspace: null,
    });

    expect(html).not.toContain('githubusercontent.com/twentyhq');
    expect(html).not.toMatch(/og:image|twitter:image/);
    expect(html).toContain('<meta name="twitter:card"');
  });

  it('points the favicon and the apple touch icon at the product icons', () => {
    const html = applyOrbivaBrandToHtml(TEMPLATE, {
      product: PRODUCT,
      workspace: null,
    });

    expect(html).toMatch(
      /<link\s+rel="icon"\s+type="image\/svg\+xml"\s+href="\/images\/orbiva\/favicon\.svg"\s+data-rh="true"\s*\/>/,
    );
    expect(html).toContain(
      '<link rel="apple-touch-icon" href="/images/orbiva/app-icon-180.png" />',
    );
    expect(html).not.toContain('/images/icons/');
  });

  it('uses the workspace accent colour, and the product violet when it has none or a bad one', () => {
    const withColour = applyOrbivaBrandToHtml(TEMPLATE, {
      product: PRODUCT,
      workspace: {
        displayName: 'Ótica X',
        brand: { ...EMPTY_BRAND, accentColor: '#AA00FF' },
      },
    });
    const withoutColour = applyOrbivaBrandToHtml(TEMPLATE, {
      product: PRODUCT,
      workspace: { displayName: 'Ótica X', brand: EMPTY_BRAND },
    });
    const withInvalidColour = applyOrbivaBrandToHtml(TEMPLATE, {
      product: PRODUCT,
      workspace: {
        displayName: 'Ótica X',
        brand: {
          ...EMPTY_BRAND,
          accentColor: 'red}</style><script>alert(1)</script>',
        },
      },
    });

    expect(withColour).toMatch(
      /<style id="orbiva-workspace-accent">\.light\{[^<]*--t-color-blue:#aa00ff;[^<]*\}<\/style>[\s\S]*<\/head>/,
    );
    expect(withColour).not.toContain('#5b3df0');
    expect(withoutColour).toContain('--t-color-blue:#5b3df0;');
    expect(withInvalidColour).toContain('--t-color-blue:#5b3df0;');
    expect(withInvalidColour).not.toContain('alert(1)');
  });

  it('uses the product violet when no workspace is resolved', () => {
    const html = applyOrbivaBrandToHtml(TEMPLATE, {
      product: PRODUCT,
      workspace: null,
    });

    expect(html.match(/<style id="orbiva-workspace-accent">/g)).toHaveLength(1);
    expect(html).toContain('--t-color-blue:#5b3df0;');
    expect(getBrandJson(html).productName).toBe('Ótica CRM');
  });

  it('points the manifest link at the given href and keeps its other attributes', () => {
    const html = applyOrbivaBrandToHtml(TEMPLATE, {
      product: PRODUCT,
      workspace: null,
      manifestHref: '/orbiva-brand/manifest.webmanifest',
    });

    expect(html).toContain(
      '<link rel="manifest" href="/orbiva-brand/manifest.webmanifest" crossorigin="use-credentials" />',
    );
    expect(html).not.toContain('/manifest.json');
  });

  it('keeps the upstream manifest link without an href', () => {
    const html = applyOrbivaBrandToHtml(TEMPLATE, {
      product: PRODUCT,
      workspace: null,
      manifestHref: null,
    });

    expect(html).toContain(
      '<link rel="manifest" href="/manifest.json" crossorigin="use-credentials" />',
    );
  });

  // FrontendService brands the output of renderFrontendHtml, where the marker is already replaced.
  it('keeps the config scripts injected by renderFrontendHtml byte for byte', () => {
    const rendered = renderFrontendHtml({
      template: TEMPLATE,
      clientConfig: { appVersion: '2.63.0', label: '</script><b>Twenty</b>' },
      iframeMediaPermissions: [
        { origin: 'https://phone.example.com', microphone: true, camera: false },
      ],
    });
    const injectedScripts = [
      ...rendered.matchAll(
        /<script id="(?:twenty-env-config|twenty-client-config|twenty-iframe-media-permissions)"[^>]*>[\s\S]*?<\/script>/g,
      ),
    ].map(([script]) => script);

    const html = applyOrbivaBrandToHtml(rendered, {
      product: PRODUCT,
      workspace: null,
    });

    expect(injectedScripts).toHaveLength(3);
    for (const script of injectedScripts) {
      expect(html).toContain(script);
    }
  });
});
