import { getOrbivaDealCardFieldMetadataIds } from '@/orbiva/deal-card/utils/getOrbivaDealCardFieldMetadataIds';

describe('getOrbivaDealCardFieldMetadataIds', () => {
  const fields = [
    { id: 'name-id', name: 'name' },
    { id: 'status-id', name: 'dealStatus' },
    { id: 'next-id', name: 'nextStepAt' },
    { id: 'title-id', name: 'nextStepTitle' },
    { id: 'interest-id', name: 'interest' },
    { id: 'contact-id', name: 'pointOfContact' },
  ];

  it('asks for the status, the next step and the contact of an opportunity board', () => {
    expect(
      getOrbivaDealCardFieldMetadataIds({ nameSingular: 'opportunity', fields }),
    ).toEqual([
      'status-id',
      'next-id',
      'title-id',
      'interest-id',
      'contact-id',
    ]);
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
