import { formatOrbivaNextStep } from '@/orbiva/deal-card/utils/formatOrbivaNextStep';
import { getOrbivaDealCardTitle } from '@/orbiva/deal-card/utils/getOrbivaDealCardTitle';
import { getOrbivaPhoneHref } from '@/orbiva/deal-card/utils/getOrbivaPhoneHref';

describe('getOrbivaDealCardTitle', () => {
  it('titles the card with the contact and keeps the rest of the deal name', () => {
    expect(
      getOrbivaDealCardTitle({
        dealName: 'Lívia Prado - lente com filtro',
        personName: 'Lívia Prado',
      }),
    ).toEqual({ title: 'Lívia Prado', subtitle: 'lente com filtro' });
    expect(
      getOrbivaDealCardTitle({ dealName: 'Multifocal', personName: 'João' }),
    ).toEqual({ title: 'João', subtitle: 'Multifocal' });
  });

  it('falls back to the deal name without a contact', () => {
    expect(getOrbivaDealCardTitle({ dealName: 'X', personName: '' })).toEqual({
      title: 'X',
      subtitle: null,
    });
  });
});

describe('formatOrbivaNextStep', () => {
  const now = new Date('2026-12-10T15:00:00Z');
  const timeZone = 'America/Sao_Paulo';

  it('says today, tomorrow or the date, with the hour', () => {
    expect(
      formatOrbivaNextStep({ nextStepAt: '2026-12-10T17:30:00Z', now, timeZone }),
    ).toBe('hoje, 14h30');
    expect(
      formatOrbivaNextStep({ nextStepAt: '2026-12-11T13:00:00Z', now, timeZone }),
    ).toBe('amanhã, 10h');
    expect(
      formatOrbivaNextStep({ nextStepAt: '2026-12-20T13:00:00Z', now, timeZone }),
    ).toBe('20/12, 10h');
    expect(formatOrbivaNextStep({ nextStepAt: null, now })).toBeNull();
  });
});

describe('getOrbivaPhoneHref', () => {
  it('builds a tel: link from the primary phone', () => {
    expect(
      getOrbivaPhoneHref({
        primaryPhoneNumber: '11 98300-1994',
        primaryPhoneCallingCode: '+55',
      }),
    ).toBe('tel:+5511983001994');
    expect(getOrbivaPhoneHref({ primaryPhoneNumber: '' })).toBeNull();
  });
});
