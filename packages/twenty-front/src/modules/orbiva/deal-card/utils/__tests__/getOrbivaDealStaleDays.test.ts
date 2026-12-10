import { getOrbivaDealStaleDays } from '@/orbiva/deal-card/utils/getOrbivaDealStaleDays';

describe('getOrbivaDealStaleDays', () => {
  const now = new Date('2026-12-10T12:00:00.000Z');
  const open = {
    objectNameSingular: 'opportunity',
    dealStatus: 'OPEN',
    now,
  };

  it('counts whole days without change from the third day on', () => {
    expect(
      getOrbivaDealStaleDays({ ...open, updatedAt: '2026-12-04T11:00:00.000Z' }),
    ).toBe(6);
    expect(
      getOrbivaDealStaleDays({ ...open, updatedAt: '2026-12-07T12:00:00.000Z' }),
    ).toBe(3);
    expect(
      getOrbivaDealStaleDays({ ...open, updatedAt: '2026-12-07T12:00:01.000Z' }),
    ).toBeNull();
  });

  it('also warns when the status is not loaded with the card', () => {
    expect(
      getOrbivaDealStaleDays({
        ...open,
        dealStatus: undefined,
        updatedAt: '2026-12-01T12:00:00.000Z',
      }),
    ).toBe(9);
  });

  it('stays quiet for closed deals, other objects and bad dates', () => {
    const old = '2026-11-01T12:00:00.000Z';

    expect(
      getOrbivaDealStaleDays({ ...open, dealStatus: 'WON', updatedAt: old }),
    ).toBeNull();
    expect(
      getOrbivaDealStaleDays({ ...open, dealStatus: 'LOST', updatedAt: old }),
    ).toBeNull();
    expect(
      getOrbivaDealStaleDays({
        ...open,
        objectNameSingular: 'company',
        updatedAt: old,
      }),
    ).toBeNull();
    expect(
      getOrbivaDealStaleDays({ ...open, updatedAt: 'not a date' }),
    ).toBeNull();
    expect(getOrbivaDealStaleDays({ ...open, updatedAt: null })).toBeNull();
  });
});
