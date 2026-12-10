import { STANDARD_OBJECTS } from 'twenty-shared/metadata';
import { isDefined } from 'twenty-shared/utils';

import { type FlatViewField } from 'src/engine/metadata-modules/flat-view-field/types/flat-view-field.type';

// Fields the Orbiva funnel card (standard opportunities kanban "By Stage") no longer shows.
// The card keeps name and amount; orbiva-base adds lead source, owner and next step.
// New workspaces get them hidden from the standard builder (compute-standard-opportunity-
// view-fields.util.ts); existing ones from the upgrade command.
const BY_STAGE_VIEW_FIELDS = STANDARD_OBJECTS.opportunity.views.byStage.viewFields;

export const ORBIVA_FUNNEL_CARD_HIDDEN_VIEW_FIELD_UNIVERSAL_IDENTIFIERS = [
  BY_STAGE_VIEW_FIELDS.createdBy.universalIdentifier,
  BY_STAGE_VIEW_FIELDS.closeDate.universalIdentifier,
  BY_STAGE_VIEW_FIELDS.company.universalIdentifier,
  BY_STAGE_VIEW_FIELDS.pointOfContact.universalIdentifier,
];

// Hides each of those fields only while it is still as upstream left it: the standard
// application's, active, visible and with no workspace override (a workspace edit of a
// standard view field is stored as an override). Running again finds nothing to do.
export const computeOrbivaFunnelCardOperations = ({
  viewFields,
  twentyStandardApplicationId,
  now,
}: {
  viewFields: FlatViewField[];
  twentyStandardApplicationId: string;
  now: string;
}): FlatViewField[] => {
  const viewFieldByUniversalIdentifier = new Map(
    viewFields.map((viewField) => [viewField.universalIdentifier, viewField]),
  );

  return ORBIVA_FUNNEL_CARD_HIDDEN_VIEW_FIELD_UNIVERSAL_IDENTIFIERS.flatMap(
    (universalIdentifier) => {
      const viewField = viewFieldByUniversalIdentifier.get(universalIdentifier);
      const isAsUpstreamLeftIt =
        isDefined(viewField) &&
        viewField.applicationId === twentyStandardApplicationId &&
        viewField.isActive &&
        viewField.isVisible &&
        !isDefined(viewField.deletedAt) &&
        Object.keys(viewField.overrides ?? {}).length === 0;

      return isAsUpstreamLeftIt
        ? [{ ...viewField, isVisible: false, updatedAt: now }]
        : [];
    },
  );
};
