import { useContext } from 'react';

import { RecordBoardContext } from '@/object-record/record-board/contexts/RecordBoardContext';
import { type FieldDefinition } from '@/object-record/record-field/ui/types/FieldDefinition';
import { type FieldMetadata } from '@/object-record/record-field/ui/types/FieldMetadata';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { isOrbivaDealCardFieldHidden } from '@/orbiva/deal-card/utils/isOrbivaDealCardFieldHidden';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';

// For RecordBoardCardBody: whether to skip a field row of this card. Reads the record the card
// already has in the store; no query of its own.
export const useIsOrbivaDealCardFieldHidden = (recordId: string) => {
  const { objectMetadataItem } = useContext(RecordBoardContext);
  const record = useAtomFamilyStateValue(recordStoreFamilyState, recordId);

  return (fieldDefinition: FieldDefinition<FieldMetadata>) =>
    isOrbivaDealCardFieldHidden({
      objectNameSingular: objectMetadataItem?.nameSingular ?? '',
      fieldDefinition,
      fieldValue: record?.[fieldDefinition.metadata.fieldName],
      fieldName: fieldDefinition.metadata.fieldName,
    });
};
