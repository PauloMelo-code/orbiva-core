import {
  formatOrbivaLeadCount,
  formatOrbivaMoney,
} from '@/orbiva/leads-bar/utils/formatOrbivaMoney';

// Intl separates "R$" from the number with a no-break space.
const plain = (text: string) => text.replace(/\u00a0/g, ' ');

describe('formatOrbivaMoney', () => {
  it('writes reais without cents, as the board', () => {
    expect(plain(formatOrbivaMoney(4_130_000_000, "'BRL'"))).toBe('R$ 4.130');
    expect(plain(formatOrbivaMoney(0))).toBe('R$ 0');
  });

  it('falls back to BRL for an unknown currency', () => {
    expect(plain(formatOrbivaMoney(620_000_000, 'XX'))).toBe('R$ 620');
  });
});

describe('formatOrbivaLeadCount', () => {
  it('agrees in number', () => {
    expect(formatOrbivaLeadCount(1)).toBe('1 lead');
    expect(formatOrbivaLeadCount(7)).toBe('7 leads');
  });
});
