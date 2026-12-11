import { getOrbivaBooleanFilterDisplayValue } from '@/orbiva/filters/utils/getOrbivaBooleanFilterDisplayValue';

describe('getOrbivaBooleanFilterDisplayValue', () => {
  it('names the two values and leaves anything else to the caller', () => {
    expect(getOrbivaBooleanFilterDisplayValue('true')).toBe('Yes');
    expect(getOrbivaBooleanFilterDisplayValue('false')).toBe('No');
    expect(getOrbivaBooleanFilterDisplayValue('')).toBeNull();
    expect(getOrbivaBooleanFilterDisplayValue(undefined)).toBeNull();
  });
});
