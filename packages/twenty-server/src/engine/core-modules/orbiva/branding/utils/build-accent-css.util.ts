import { isHexColor } from 'src/engine/core-modules/orbiva/branding/utils/is-hex-color.util';

type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

// Percentage of the accent in each step of the 12-step scale; step 9 is the colour itself.
// Light: tints towards white, then shades towards black for text. Dark: the reverse.
const LIGHT_STEPS: Record<Step, [number, 'white' | 'black']> = {
  1: [3, 'white'],
  2: [6, 'white'],
  3: [12, 'white'],
  4: [18, 'white'],
  5: [26, 'white'],
  6: [36, 'white'],
  7: [48, 'white'],
  8: [64, 'white'],
  9: [100, 'white'],
  10: [90, 'black'],
  11: [75, 'black'],
  12: [45, 'black'],
};

const DARK_STEPS: Record<Step, [number, 'white' | 'black']> = {
  1: [8, 'black'],
  2: [11, 'black'],
  3: [18, 'black'],
  4: [25, 'black'],
  5: [32, 'black'],
  6: [40, 'black'],
  7: [50, 'black'],
  8: [62, 'black'],
  9: [100, 'black'],
  10: [88, 'white'],
  11: [55, 'white'],
  12: [25, 'white'],
};

// The 34 variables the upstream Salesfarce theme overrides, mapped to a step of the scale.
const VARIABLE_STEPS: [string, Step][] = [
  ['--t-accent-primary', 5],
  ['--t-accent-secondary', 5],
  ['--t-accent-tertiary', 3],
  ['--t-accent-quaternary', 2],
  ['--t-accent-accent3570', 8],
  ['--t-accent-accent4060', 8],
  ...Array.from(
    { length: 12 },
    (_, index): [string, Step] => [
      `--t-accent-accent${index + 1}`,
      (index + 1) as Step,
    ],
  ),
  ['--t-color-blue', 9],
  ...Array.from(
    { length: 12 },
    (_, index): [string, Step] => [
      `--t-color-blue${index + 1}`,
      (index + 1) as Step,
    ],
  ),
  ['--t-border-color-blue', 7],
  ['--t-tag-background-blue', 3],
  ['--t-tag-text-blue', 11],
];

const buildDeclarations = (
  color: string,
  steps: Record<Step, [number, 'white' | 'black']>,
): string =>
  VARIABLE_STEPS.map(([variable, step]) => {
    const [percentage, mixWith] = steps[step];
    const value =
      percentage === 100
        ? color
        : `color-mix(in oklab,${color} ${percentage}%,${mixWith})`;

    return `${variable}:${value};`;
  }).join('');

// Unlayered rules win over the @layer twenty-ui theme without !important.
export const buildAccentCss = (accentColor: string): string => {
  if (!isHexColor(accentColor)) {
    throw new Error('accentColor must be #RRGGBB');
  }

  const color = accentColor.toLowerCase();

  return `.light{${buildDeclarations(color, LIGHT_STEPS)}}.dark{${buildDeclarations(color, DARK_STEPS)}}`;
};
