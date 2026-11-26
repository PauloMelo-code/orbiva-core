import {
  ORBIVA_BRAND_ELEMENT_ID,
  type OrbivaBrand,
  parseOrbivaBrand,
} from 'twenty-shared/orbiva';

let cachedOrbivaBrand: OrbivaBrand | null | undefined;

// The block is injected by the server into index.html; it is read once and kept in memory.
// null when the page was not served by Orbiva (unit tests, Storybook).
export const getOrbivaBrandOrNull = (): OrbivaBrand | null => {
  if (cachedOrbivaBrand === undefined) {
    const element =
      typeof document === 'undefined'
        ? null
        : document.getElementById(ORBIVA_BRAND_ELEMENT_ID);

    cachedOrbivaBrand =
      element === null ? null : parseOrbivaBrand(element.textContent);
  }

  return cachedOrbivaBrand;
};

// Without the block: productName 'Twenty' and no links, as upstream.
export const getOrbivaBrand = (): OrbivaBrand =>
  getOrbivaBrandOrNull() ?? parseOrbivaBrand(null);
