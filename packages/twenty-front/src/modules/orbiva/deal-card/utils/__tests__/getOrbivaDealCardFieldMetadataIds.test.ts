import { getOrbivaDealCardFieldMetadataIds } from '@/orbiva/deal-card/utils/getOrbivaDealCardFieldMetadataIds';

describe('getOrbivaDealCardFieldMetadataIds', () => {
  const fields = [
    { id: 'name-id', name: 'name' },
    { id: 'status-id', name: 'dealStatus' },
    { id: 'next-id', name: 'nextStepAt' },
  ];

  it('asks for the status and the next step of an opportunity board', () => {
    expect(
      getOrbivaDealCardFieldMetadataIds({ nameSingular: 'opportunity', fields }),
    ).toEqual(['status-id', 'next-id']);
  });

  it('asks for nothing elsewhere or without the app fields', () => {
    expect(
      getOrbivaDealCardFieldMetadataIds({ nameSingular: 'company', fields }),
    ).toEqual([]);
    expect(
      getOrbivaDealCardFieldMetadataIds({
        nameSingular: 'opportunity',
        fields: [{ id: 'name-id', name: 'name' }],
      }),
    ).toEqual([]);
  });
});
