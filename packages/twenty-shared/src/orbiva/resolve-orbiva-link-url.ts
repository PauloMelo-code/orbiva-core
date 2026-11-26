import { type OrbivaBrand } from './parse-orbiva-brand';

export type OrbivaLink = 'terms' | 'privacy-policy' | 'docs' | 'source-code';

// With the brand block (served by Orbiva) a link goes to the configured URL or is hidden (null),
// never to twenty.com. Without it (unit tests, Storybook) the upstream URL is kept.
export const resolveOrbivaLinkUrl = (
  brand: OrbivaBrand | null,
  link: OrbivaLink,
  upstreamUrl: string | null,
): string | null => {
  if (brand === null) {
    return upstreamUrl;
  }

  switch (link) {
    case 'terms':
      return brand.termsUrl;
    case 'privacy-policy':
      return brand.privacyUrl;
    case 'docs':
      return brand.docsUrl;
    case 'source-code':
      return brand.sourceCodeUrl;
  }
};
