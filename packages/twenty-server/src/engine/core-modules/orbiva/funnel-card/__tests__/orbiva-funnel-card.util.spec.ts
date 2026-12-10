import { STANDARD_OBJECTS } from 'twenty-shared/metadata';

import { type FlatViewField } from 'src/engine/metadata-modules/flat-view-field/types/flat-view-field.type';
import {
  computeOrbivaFunnelCardOperations,
  ORBIVA_FUNNEL_CARD_HIDDEN_VIEW_FIELD_UNIVERSAL_IDENTIFIERS,
} from 'src/engine/core-modules/orbiva/funnel-card/orbiva-funnel-card.util';

const STANDARD_APP_ID = 'standard-app';
const NOW = '2026-12-10T00:00:00.000Z';
const BY_STAGE = STANDARD_OBJECTS.opportunity.views.byStage.viewFields;

const buildViewField = (
  universalIdentifier: string,
  overrides: Partial<FlatViewField> = {},
): FlatViewField =>
  ({
    id: universalIdentifier,
    universalIdentifier,
    applicationId: STANDARD_APP_ID,
    isActive: true,
    isVisible: true,
    deletedAt: null,
    overrides: null,
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }) as FlatViewField;

// The six standard card fields as upstream creates them.
const buildUpstreamCard = () =>
  Object.values(BY_STAGE).map(({ universalIdentifier }) =>
    buildViewField(universalIdentifier),
  );

const compute = (viewFields: FlatViewField[]) =>
  computeOrbivaFunnelCardOperations({
    viewFields,
    twentyStandardApplicationId: STANDARD_APP_ID,
    now: NOW,
  });

describe('computeOrbivaFunnelCardOperations', () => {
  it('hides created by, close date, company and point of contact, keeps name and amount', () => {
    const updates = compute(buildUpstreamCard());

    expect(updates.map((viewField) => viewField.universalIdentifier)).toEqual(
      ORBIVA_FUNNEL_CARD_HIDDEN_VIEW_FIELD_UNIVERSAL_IDENTIFIERS,
    );
    expect(updates.every((viewField) => viewField.isVisible === false)).toBe(
      true,
    );
    expect(updates.every((viewField) => viewField.updatedAt === NOW)).toBe(
      true,
    );
    expect(
      updates.some(
        (viewField) =>
          viewField.universalIdentifier ===
            BY_STAGE.name.universalIdentifier ||
          viewField.universalIdentifier === BY_STAGE.amount.universalIdentifier,
      ),
    ).toBe(false);
  });

  it('does nothing the second time', () => {
    const once = compute(buildUpstreamCard());
    const updatedById = new Map(once.map((field) => [field.id, field]));
    const afterFirstRun = buildUpstreamCard().map(
      (field) => updatedById.get(field.id) ?? field,
    );

    expect(compute(afterFirstRun)).toEqual([]);
  });

  it('leaves a field the workspace changed, removed or deactivated', () => {
    const changed = BY_STAGE.createdBy.universalIdentifier;
    const deleted = BY_STAGE.closeDate.universalIdentifier;
    const inactive = BY_STAGE.company.universalIdentifier;

    const viewFields = buildUpstreamCard().map((viewField) => {
      switch (viewField.universalIdentifier) {
        case changed:
          return {
            ...viewField,
            overrides: { someAuthor: { position: 9 } },
          } as unknown as FlatViewField;
        case deleted:
          return { ...viewField, deletedAt: NOW };
        case inactive:
          return { ...viewField, isActive: false };
        default:
          return viewField;
      }
    });

    expect(
      compute(viewFields).map((viewField) => viewField.universalIdentifier),
    ).toEqual([BY_STAGE.pointOfContact.universalIdentifier]);
  });

  it('leaves a field that belongs to another application or is missing', () => {
    expect(
      compute([
        buildViewField(BY_STAGE.createdBy.universalIdentifier, {
          applicationId: 'other-app',
        }),
      ]),
    ).toEqual([]);
    expect(compute([])).toEqual([]);
  });
});
