// Fields the funnel card footer reads (orbiva-base `dealStatus` and `nextStepAt`), requested by
// the board query along with the visible ones, so the footer does not depend on the view showing
// or filtering them. Same query, a few more columns: no request of its own.
const ORBIVA_DEAL_CARD_FIELD_NAMES = ['dealStatus', 'nextStepAt'];

export const getOrbivaDealCardFieldMetadataIds = (objectMetadataItem: {
  nameSingular: string;
  fields: { id: string; name: string }[];
}): string[] =>
  objectMetadataItem.nameSingular === 'opportunity'
    ? objectMetadataItem.fields
        .filter((field) => ORBIVA_DEAL_CARD_FIELD_NAMES.includes(field.name))
        .map((field) => field.id)
    : [];
