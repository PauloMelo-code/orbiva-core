// Front components of the orbiva-base app that collect what the server deal rules need
// for a status (orbiva-base src/constants/universal-identifiers.ts): LOST needs an active
// loss reason (T01), WON the sale fields (T20).
const MARK_LOST_FORM_UNIVERSAL_IDENTIFIER = '8e703e98-62af-447a-ace4-ac231cdc893e';
const REGISTER_SALE_FORM_UNIVERSAL_IDENTIFIER =
  '782e0b78-6a85-4df3-8ae2-b7ef6f87a753';
// Next step form (creates the deal's next dated task), opened by the funnel card quick action.
export const ORBIVA_NEXT_STEP_FORM_UNIVERSAL_IDENTIFIER =
  '6a99d088-d184-4d8c-914d-0b30ad104227';

const DEAL_STATUS_FORM_UNIVERSAL_IDENTIFIERS = new Map<string, string>([
  ['LOST', MARK_LOST_FORM_UNIVERSAL_IDENTIFIER],
  ['WON', REGISTER_SALE_FORM_UNIVERSAL_IDENTIFIER],
]);

// Funnel fields: the standard `stage` and the niche ones (`opticalStage`, ...), named as the
// core deal rules read them.
const isStageFieldName = (fieldName: string) =>
  fieldName === 'stage' || fieldName.endsWith('Stage');

export type OrbivaDealStatusForm = {
  universalIdentifier: string;
  // Set when the deal goes to the funnel's last stage: the sale form saves it with the sale.
  stage: { fieldName: string; value: string } | null;
};

// The form for setting `opportunity.<fieldName>` to `value`, or null when that change needs
// no form: dealStatus LOST or WON, or the last stage of a funnel (a sale).
export const getOrbivaDealStatusForm = ({
  objectNameSingular,
  fieldName,
  value,
  lastStageValue = null,
}: {
  objectNameSingular: string;
  fieldName: string;
  value: unknown;
  lastStageValue?: string | null;
}): OrbivaDealStatusForm | null => {
  if (objectNameSingular !== 'opportunity' || typeof value !== 'string') {
    return null;
  }

  if (fieldName === 'dealStatus') {
    const universalIdentifier =
      DEAL_STATUS_FORM_UNIVERSAL_IDENTIFIERS.get(value);

    return universalIdentifier === undefined
      ? null
      : { universalIdentifier, stage: null };
  }

  if (isStageFieldName(fieldName) && value === lastStageValue) {
    return {
      universalIdentifier: REGISTER_SALE_FORM_UNIVERSAL_IDENTIFIER,
      stage: { fieldName, value },
    };
  }

  return null;
};

// Value of the last option of a SELECT by position: the funnel's closing stage.
export const getLastOptionValue = (
  options: { value: string; position: number }[] | null | undefined,
): string | null => {
  let last: { value: string; position: number } | null = null;

  for (const option of options ?? []) {
    if (last === null || option.position > last.position) {
      last = option;
    }
  }

  return last?.value ?? null;
};

// Session storage key through which the host hands the sale form the stage to save
// (orbiva-base register-sale-form reads it once, then removes it).
export const getOrbivaDealFormStageStorageKey = (recordId: string) =>
  `orbiva.dealFormStage.${recordId}`;
