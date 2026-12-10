import { type FieldDefinition } from '@/object-record/record-field/ui/types/FieldDefinition';
import { type FieldMetadata } from '@/object-record/record-field/ui/types/FieldMetadata';
import { isFieldValueEmpty } from '@/object-record/record-field/ui/utils/isFieldValueEmpty';

// A funnel card shows only filled fields (approved board, Leads.dc.html): an empty field row
// ("Valor", "Origem do lead"...) is not rendered on an opportunity card. Same emptiness test
// as the inline cell's placeholder (useIsFieldEmpty). Other objects keep every row.
export const isOrbivaDealCardFieldHidden = ({
  objectNameSingular,
  fieldDefinition,
  fieldValue,
}: {
  objectNameSingular: string;
  fieldDefinition: Pick<FieldDefinition<FieldMetadata>, 'type'>;
  fieldValue: unknown;
}): boolean =>
  objectNameSingular === 'opportunity' &&
  isFieldValueEmpty({ fieldDefinition, fieldValue });
