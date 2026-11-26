export type OrbivaBrand = {
  productName: string;
  description: string;
  sourceCodeUrl: string | null;
  docsUrl: string | null;
  termsUrl: string | null;
  privacyUrl: string | null;
  supportUrl: string | null;
};

// Id of the <script type="application/json"> block the server injects into index.html.
export const ORBIVA_BRAND_ELEMENT_ID = 'orbiva-brand';

const toNonBlankStringOrNull = (value: unknown): string | null =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;

const toHttpUrlOrNull = (value: unknown): string | null => {
  const url = toNonBlankStringOrNull(value);

  return url !== null && /^https?:\/\//i.test(url) ? url : null;
};

// Without the block (unit tests, Storybook) everything stays as upstream: Twenty, no links.
export const parseOrbivaBrand = (
  text: string | null | undefined,
): OrbivaBrand => {
  let value: unknown = null;

  try {
    value = JSON.parse(text ?? '');
  } catch {
    value = null;
  }

  const brand: Record<string, unknown> =
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};

  return {
    productName: toNonBlankStringOrNull(brand.productName) ?? 'Twenty',
    description: toNonBlankStringOrNull(brand.description) ?? '',
    sourceCodeUrl: toHttpUrlOrNull(brand.sourceCodeUrl),
    docsUrl: toHttpUrlOrNull(brand.docsUrl),
    termsUrl: toHttpUrlOrNull(brand.termsUrl),
    privacyUrl: toHttpUrlOrNull(brand.privacyUrl),
    supportUrl: toHttpUrlOrNull(brand.supportUrl),
  };
};
