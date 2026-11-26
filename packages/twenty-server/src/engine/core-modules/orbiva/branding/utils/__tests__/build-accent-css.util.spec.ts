import { buildAccentCss } from 'src/engine/core-modules/orbiva/branding/utils/build-accent-css.util';

// Same list the upstream Salesfarce theme overrides (twenty-front/src/modules/salesfarce/styles).
const ACCENT_VARIABLES = [
  '--t-accent-primary',
  '--t-accent-secondary',
  '--t-accent-tertiary',
  '--t-accent-quaternary',
  '--t-accent-accent3570',
  '--t-accent-accent4060',
  ...Array.from({ length: 12 }, (_, index) => `--t-accent-accent${index + 1}`),
  '--t-color-blue',
  ...Array.from({ length: 12 }, (_, index) => `--t-color-blue${index + 1}`),
  '--t-border-color-blue',
  '--t-tag-background-blue',
  '--t-tag-text-blue',
].sort();

const getBlock = (css: string, selector: string) =>
  css.match(new RegExp(`(?:^|\\})\\${selector}\\{([^}]*)\\}`))?.[1];

const getDeclaredVariables = (block: string | undefined) =>
  (block ?? '')
    .split(';')
    .filter((declaration) => declaration.length > 0)
    .map((declaration) => declaration.split(':')[0])
    .sort();

describe('buildAccentCss', () => {
  it('defines exactly the 34 variables for .light and for .dark', () => {
    const css = buildAccentCss('#1A2B3C');

    expect(ACCENT_VARIABLES).toHaveLength(34);
    expect(getDeclaredVariables(getBlock(css, '.light'))).toEqual(
      ACCENT_VARIABLES,
    );
    expect(getDeclaredVariables(getBlock(css, '.dark'))).toEqual(
      ACCENT_VARIABLES,
    );
  });

  it('uses the colour itself as the main step and derives the rest with color-mix', () => {
    const lightBlock = getBlock(buildAccentCss('#1A2B3C'), '.light') ?? '';

    expect(lightBlock).toContain('--t-color-blue:#1a2b3c;');
    expect(lightBlock).toContain('--t-accent-accent9:#1a2b3c;');
    expect(lightBlock).toMatch(
      /--t-accent-accent1:color-mix\(in oklab,#1a2b3c \d+%,white\);/,
    );
    expect(lightBlock).toMatch(
      /--t-accent-accent12:color-mix\(in oklab,#1a2b3c \d+%,black\);/,
    );
  });

  it.each([
    '#fff',
    'red',
    '#12345g',
    '#123456;}',
    '#123456}</style><script>alert(1)</script>',
    '',
  ])('buildAccentCss throws on a colour that is not #RRGGBB (%p)', (colour) => {
    expect(() => buildAccentCss(colour)).toThrow();
  });
});
