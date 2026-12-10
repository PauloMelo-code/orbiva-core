import {
  getLastOptionValue,
  getOrbivaDealStatusForm,
} from '@/orbiva/deal-forms/utils/getOrbivaDealStatusForm';
import {
  isOrbivaModalFrontComponent,
  isOrbivaStageAwareFrontComponent,
} from '@/orbiva/deal-forms/utils/isOrbivaModalFrontComponent';

const MARK_LOST = '8e703e98-62af-447a-ace4-ac231cdc893e';
const REGISTER_SALE = '782e0b78-6a85-4df3-8ae2-b7ef6f87a753';

describe('isOrbivaModalFrontComponent', () => {
  it('is true only for a name ending with :modal', () => {
    expect(
      isOrbivaModalFrontComponent({ name: 'register-sale-form:modal' }),
    ).toBe(true);
    expect(isOrbivaModalFrontComponent({ name: 'register-sale-form' })).toBe(
      false,
    );
    expect(isOrbivaModalFrontComponent({ name: ':modal-form' })).toBe(false);
    expect(isOrbivaModalFrontComponent({ name: null })).toBe(false);
    expect(isOrbivaModalFrontComponent(null)).toBe(false);
    expect(isOrbivaModalFrontComponent(undefined)).toBe(false);
  });

  it('knows the sale form that saves a stage by its :stage token', () => {
    expect(
      isOrbivaStageAwareFrontComponent({
        name: 'register-sale-form:stage:modal',
      }),
    ).toBe(true);
    expect(
      isOrbivaModalFrontComponent({ name: 'register-sale-form:stage:modal' }),
    ).toBe(true);
    expect(
      isOrbivaStageAwareFrontComponent({ name: 'register-sale-form:modal' }),
    ).toBe(false);
    expect(
      isOrbivaStageAwareFrontComponent({ name: 'register-sale-form:stage:' }),
    ).toBe(false);
  });
});

describe('getOrbivaDealStatusForm', () => {
  const deal = { objectNameSingular: 'opportunity', fieldName: 'dealStatus' };
  const funnel = {
    objectNameSingular: 'opportunity',
    lastStageValue: 'CUSTOMER',
  };

  it('maps LOST and WON to the orbiva-base forms, without a stage', () => {
    expect(
      getOrbivaDealStatusForm({ ...deal, value: 'LOST' })?.universalIdentifier,
    ).toBe(MARK_LOST);
    expect(
      getOrbivaDealStatusForm({ ...deal, value: 'WON' })?.universalIdentifier,
    ).toBe(REGISTER_SALE);
    expect(getOrbivaDealStatusForm({ ...deal, value: 'WON' })?.stage).toBeNull();
  });

  it('opens the sale form with the stage for the last stage of a funnel', () => {
    const standard = getOrbivaDealStatusForm({
      ...funnel,
      fieldName: 'stage',
      value: 'CUSTOMER',
    });

    expect(standard?.universalIdentifier).toBe(REGISTER_SALE);
    expect(standard?.stage?.fieldName).toBe('stage');
    expect(standard?.stage?.value).toBe('CUSTOMER');
    expect(
      getOrbivaDealStatusForm({
        objectNameSingular: 'opportunity',
        fieldName: 'opticalStage',
        value: 'DELIVERED',
        lastStageValue: 'DELIVERED',
      })?.stage?.fieldName,
    ).toBe('opticalStage');
  });

  it('needs no form for other stages, fields, values or objects', () => {
    expect(
      getOrbivaDealStatusForm({ ...funnel, fieldName: 'stage', value: 'PROPOSAL' }),
    ).toBeNull();
    expect(
      getOrbivaDealStatusForm({ ...funnel, fieldName: 'source', value: 'CUSTOMER' }),
    ).toBeNull();
    expect(
      getOrbivaDealStatusForm({
        objectNameSingular: 'opportunity',
        fieldName: 'stage',
        value: 'CUSTOMER',
      }),
    ).toBeNull();
    expect(getOrbivaDealStatusForm({ ...deal, value: 'OPEN' })).toBeNull();
    expect(getOrbivaDealStatusForm({ ...deal, value: 'toString' })).toBeNull();
    expect(getOrbivaDealStatusForm({ ...deal, value: null })).toBeNull();
    expect(
      getOrbivaDealStatusForm({
        ...deal,
        objectNameSingular: 'company',
        value: 'WON',
      }),
    ).toBeNull();
  });
});

describe('getLastOptionValue', () => {
  it('takes the highest position, whatever the order of the list', () => {
    expect(
      getLastOptionValue([
        { value: 'NEW', position: 0 },
        { value: 'CUSTOMER', position: 4 },
        { value: 'MEETING', position: 2 },
      ]),
    ).toBe('CUSTOMER');
    expect(getLastOptionValue([])).toBeNull();
    expect(getLastOptionValue(null)).toBeNull();
  });
});
