// Fields the funnel card reads beyond the view's visible ones: orbiva-base `dealStatus`,
// `nextStepAt` and `nextStepTitle` (warning and next step line), `interest` (the line under
// the title) and the contact (`pointOfContact`, the card title
// and the call action). Requested by the board query along with the visible ones, so the card
// does not depend on the view showing them. Same query, a few more columns.
const ORBIVA_DEAL_CARD_FIELD_NAMES = [
  'dealStatus',
  'nextStepAt',
  'nextStepTitle',
  'interest',
  'pointOfContact',
];

export const getOrbivaDealCardFieldMetadataIds = (objectMetadataItem: {
  nameSingular: string;
  fields: { id: string; name: string }[];
}): string[] =>
  objectMetadataItem.nameSingular === 'opportunity'
    ? objectMetadataItem.fields
        .filter((field) => ORBIVA_DEAL_CARD_FIELD_NAMES.includes(field.name))
        .map((field) => field.id)
    : [];
