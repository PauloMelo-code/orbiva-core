import { type FieldDefinition } from '@/object-record/record-field/ui/types/FieldDefinition';
import { type FieldMetadata } from '@/object-record/record-field/ui/types/FieldMetadata';
import { isFieldValueEmpty } from '@/object-record/record-field/ui/utils/isFieldValueEmpty';

// A funnel card shows only filled fields (approved board, Leads.dc.html): an empty field row
// ("Valor", "Origem do lead"...) is not rendered on an opportunity card. Same emptiness test
// as the inline cell's placeholder (useIsFieldEmpty). The board's card has no row for the next
// step date (the footer writes it), the owner, or the interest (the line under the title).
// Other objects keep every row.
const ORBIVA_DEAL_CARD_ROWLESS_FIELD_NAMES = ['nextStepAt', 'owner', 'interest'];

export const isOrbivaDealCardFieldHidden = ({
  objectNameSingular,
  fieldDefinition,
  fieldValue,
  fieldName,
}: {
  objectNameSingular: string;
  fieldDefinition: Pick<FieldDefinition<FieldMetadata>, 'type'>;
  fieldValue: unknown;
  fieldName?: string;
}): boolean =>
  objectNameSingular === 'opportunity' &&
  (ORBIVA_DEAL_CARD_ROWLESS_FIELD_NAMES.includes(fieldName ?? '') ||
    isFieldValueEmpty({ fieldDefinition, fieldValue }));
