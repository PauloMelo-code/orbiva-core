import { type RecordGqlFields } from 'twenty-shared/types';

// The board query loads the contact of an opportunity with its identifier fields only; the
// card's call action also needs the contact's phone, so it is added to that relation when the
// person's phones are readable. Anything else in the query is left as is.
export const withOrbivaDealCardGqlFields = ({
  objectNameSingular,
  objectMetadataItems,
  recordGqlFields,
}: {
  objectNameSingular: string;
  objectMetadataItems: {
    nameSingular: string;
    readableFields: { name: string }[];
  }[];
  recordGqlFields: RecordGqlFields;
}): RecordGqlFields => {
  const pointOfContact = recordGqlFields.pointOfContact;
  const canReadPhones = objectMetadataItems.some(
    (item) =>
      item.nameSingular === 'person' &&
      item.readableFields.some((field) => field.name === 'phones'),
  );

  if (
    objectNameSingular !== 'opportunity' ||
    typeof pointOfContact !== 'object' ||
    pointOfContact === null ||
    'relationFieldName' in pointOfContact ||
    !canReadPhones
  ) {
    return recordGqlFields;
  }

  return {
    ...recordGqlFields,
    pointOfContact: { ...pointOfContact, phones: true },
  };
};
