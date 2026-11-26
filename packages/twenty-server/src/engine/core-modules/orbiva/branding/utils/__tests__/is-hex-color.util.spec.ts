import { isHexColor } from 'src/engine/core-modules/orbiva/branding/utils/is-hex-color.util';

describe('isHexColor', () => {
  it.each(['#1A2b3C', '#000000', '#ffffff'])('accepts %s', (value) => {
    expect(isHexColor(value)).toBe(true);
  });

  it.each([
    '#fff',
    'red',
    '#12345g',
    '#123456;}',
    '#123456\n',
    ' #123456',
    '123456',
    null,
    undefined,
    123456,
  ])('refuses %p', (value) => {
    expect(isHexColor(value)).toBe(false);
  });
});
