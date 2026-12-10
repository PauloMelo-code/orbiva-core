import { getOrbivaDealCardWarning } from '@/orbiva/deal-card/utils/getOrbivaDealCardWarning';

describe('getOrbivaDealCardWarning', () => {
  const now = new Date('2026-12-10T12:00:00.000Z');
  const fresh = '2026-12-10T08:00:00.000Z';
  const sixDaysAgo = '2026-12-04T11:00:00.000Z';
  const open = {
    objectNameSingular: 'opportunity',
    dealStatus: 'OPEN',
    nextStepAt: '2026-12-11T09:00:00.000Z',
    now,
  };

  it('warns about a missing next step first, with the days when also stale', () => {
    expect(
      getOrbivaDealCardWarning({ ...open, nextStepAt: null, updatedAt: fresh }),
    ).toBe('Sem próximo passo');
    expect(
      getOrbivaDealCardWarning({
        ...open,
        nextStepAt: null,
        updatedAt: sixDaysAgo,
      }),
    ).toBe('Sem próximo passo · parado há 6 dias');
  });

  it('shows only the stale days when there is a next step', () => {
    expect(getOrbivaDealCardWarning({ ...open, updatedAt: sixDaysAgo })).toBe(
      'Parado há 6 dias',
    );
    expect(getOrbivaDealCardWarning({ ...open, updatedAt: fresh })).toBeNull();
  });

  it('does not claim a missing next step when the card did not load the field or the status', () => {
    expect(
      getOrbivaDealCardWarning({
        ...open,
        nextStepAt: undefined,
        updatedAt: fresh,
      }),
    ).toBeNull();
    expect(
      getOrbivaDealCardWarning({
        ...open,
        dealStatus: undefined,
        nextStepAt: null,
        updatedAt: fresh,
      }),
    ).toBeNull();
  });

  it('stays quiet for closed deals', () => {
    expect(
      getOrbivaDealCardWarning({
        ...open,
        dealStatus: 'WON',
        nextStepAt: null,
        updatedAt: sixDaysAgo,
      }),
    ).toBeNull();
  });
});
