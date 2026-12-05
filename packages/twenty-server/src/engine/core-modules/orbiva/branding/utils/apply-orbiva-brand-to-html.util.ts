import { isNonEmptyString } from '@sniptt/guards';
import { ORBIVA_BRAND_ELEMENT_ID } from 'twenty-shared/orbiva';

import { escapeHtml } from 'src/engine/core-modules/emailing-domain/utils/escape-html.util';
import { serializeJsonForHtmlScript } from 'src/engine/core-modules/frontend/utils/serialize-json-for-html-script.util';
import {
  ORBIVA_APPLE_TOUCH_ICON_PATH,
  ORBIVA_DEFAULT_ACCENT_COLOR,
  ORBIVA_FAVICON_PATH,
} from 'src/engine/core-modules/orbiva/branding/orbiva-brand-assets.const';
import { type OrbivaProductBrand } from 'src/engine/core-modules/orbiva/branding/orbiva-product-brand.service';
import { type OrbivaWorkspaceBrand } from 'src/engine/core-modules/orbiva/branding/orbiva-workspace-brand.service';
import { buildAccentCss } from 'src/engine/core-modules/orbiva/branding/utils/build-accent-css.util';
import { isHexColor } from 'src/engine/core-modules/orbiva/branding/utils/is-hex-color.util';

export const ORBIVA_WORKSPACE_ACCENT_ELEMENT_ID = 'orbiva-workspace-accent';

const TITLE_META_KEYS = new Set(['og:title', 'twitter:title']);
const DESCRIPTION_META_KEYS = new Set([
  'description',
  'og:description',
  'twitter:description',
]);
const IMAGE_META_KEYS = new Set(['og:image', 'twitter:image']);

const brandMetaTag = (
  tag: string,
  { productName, description }: OrbivaProductBrand,
): string => {
  const key = tag.match(/\b(?:name|property)="([^"]+)"/)?.[1];

  if (key === undefined) {
    return tag;
  }

  if (IMAGE_META_KEYS.has(key) && tag.includes('githubusercontent.com/twentyhq')) {
    return '';
  }

  const content = TITLE_META_KEYS.has(key)
    ? productName
    : DESCRIPTION_META_KEYS.has(key)
      ? description
      : undefined;

  if (content === undefined) {
    return tag;
  }

  return tag.replace(/\bcontent="[^"]*"/, () => `content="${escapeHtml(content)}"`);
};

// Values passed here are constants of ours, so they are not escaped.
const setAttribute = (tag: string, name: string, value: string): string =>
  tag.replace(new RegExp(`\\b${name}="[^"]*"`), () => `${name}="${value}"`);

export const applyOrbivaBrandToHtml = (
  html: string,
  input: {
    product: OrbivaProductBrand;
    workspace: {
      displayName: string | null;
      brand: OrbivaWorkspaceBrand;
    } | null;
    // Branded web manifest route; null keeps the upstream manifest link.
    manifestHref?: string | null;
  },
): string => {
  const { product, workspace, manifestHref } = input;
  const workspaceAccent = workspace?.brand.accentColor;

  // No accent (or a bad stored one, which must never break the page): the product's own violet.
  const accentColor = isHexColor(workspaceAccent)
    ? workspaceAccent
    : ORBIVA_DEFAULT_ACCENT_COLOR;
  const accentStyle = `<style id="${ORBIVA_WORKSPACE_ACCENT_ELEMENT_ID}">${buildAccentCss(accentColor)}</style>`;

  const brandJson = serializeJsonForHtmlScript({
    productName: product.productName,
    description: product.description,
    sourceCodeUrl: product.sourceCodeUrl,
    docsUrl: product.docsUrl,
    termsUrl: product.termsUrl,
    privacyUrl: product.privacyUrl,
    supportUrl: product.supportUrl,
  });

  // Replacer functions everywhere: a `$` in a value must not be read as a replacement pattern.
  return html
    .replace(
      /<title>[\s\S]*?<\/title>/,
      () => `<title>${escapeHtml(product.productName)}</title>`,
    )
    .replace(/<meta\b[^>]*>/g, (tag) => brandMetaTag(tag, product))
    // Static icons until the front's PageFavicon takes over the `rel="icon"` tag (data-rh kept).
    .replace(/<link\b[^>]*\brel="icon"[^>]*>/g, (tag) =>
      setAttribute(
        setAttribute(tag, 'href', ORBIVA_FAVICON_PATH),
        'type',
        'image/svg+xml',
      ),
    )
    .replace(/<link\b[^>]*\brel="apple-touch-icon"[^>]*>/g, (tag) =>
      setAttribute(tag, 'href', ORBIVA_APPLE_TOUCH_ICON_PATH),
    )
    .replace(/<link\b[^>]*\brel="manifest"[^>]*>/g, (tag) =>
      isNonEmptyString(manifestHref)
        ? tag.replace(/\bhref="[^"]*"/, () => `href="${escapeHtml(manifestHref)}"`)
        : tag,
    )
    .replace(
      '</head>',
      () =>
        `${accentStyle}<script id="${ORBIVA_BRAND_ELEMENT_ID}" type="application/json">${brandJson}</script></head>`,
    );
};
