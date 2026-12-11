import { FieldMetadataType } from '~/generated-metadata/graphql';

import { isOrbivaDealCardFieldHidden } from '@/orbiva/deal-card/utils/isOrbivaDealCardFieldHidden';

describe('isOrbivaDealCardFieldHidden', () => {
  const dateTime = { type: FieldMetadataType.DATE_TIME };

  it('hides an empty field of an opportunity card', () => {
    expect(
      isOrbivaDealCardFieldHidden({
        objectNameSingular: 'opportunity',
        fieldDefinition: dateTime,
        fieldValue: null,
      }),
    ).toBe(true);
  });

  it('keeps a filled field, and every field elsewhere', () => {
    expect(
      isOrbivaDealCardFieldHidden({
        objectNameSingular: 'opportunity',
        fieldDefinition: dateTime,
        fieldValue: '2026-12-20T13:00:00.000Z',
      }),
    ).toBe(false);
    expect(
      isOrbivaDealCardFieldHidden({
        objectNameSingular: 'company',
        fieldDefinition: dateTime,
        fieldValue: null,
      }),
    ).toBe(false);
  });

  it('leaves the next step date to the card footer', () => {
    expect(
      isOrbivaDealCardFieldHidden({
        objectNameSingular: 'opportunity',
        fieldDefinition: dateTime,
        fieldValue: '2026-12-20T13:00:00.000Z',
        fieldName: 'nextStepAt',
      }),
    ).toBe(true);
  });

  it('has no owner row, as the board', () => {
    expect(
      isOrbivaDealCardFieldHidden({
        objectNameSingular: 'opportunity',
        fieldDefinition: dateTime,
        fieldValue: 'filled',
        fieldName: 'owner',
      }),
    ).toBe(true);
  });
});
