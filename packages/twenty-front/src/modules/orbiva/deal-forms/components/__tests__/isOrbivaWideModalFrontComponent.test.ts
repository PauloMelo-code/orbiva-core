import {
  isOrbivaModalFrontComponent,
  isOrbivaStageAwareFrontComponent,
  isOrbivaWideModalFrontComponent,
} from '@/orbiva/deal-forms/utils/isOrbivaModalFrontComponent';

// The modal frame's width marker (OrbivaFrontComponentModal reads it through the presentation).
describe('isOrbivaWideModalFrontComponent', () => {
  it('is true for a modal carrying :wide: before the suffix', () => {
    expect(
      isOrbivaWideModalFrontComponent({ name: 'mark-lost-form:wide:modal' }),
    ).toBe(true);
    expect(
      isOrbivaWideModalFrontComponent({
        name: 'register-sale-form:stage:wide:modal',
      }),
    ).toBe(true);
  });

  it('is false for the default frame and for non-modal names', () => {
    expect(
      isOrbivaWideModalFrontComponent({ name: 'next-step-form:modal' }),
    ).toBe(false);
    expect(isOrbivaWideModalFrontComponent({ name: 'report:wide:' })).toBe(
      false,
    );
    expect(isOrbivaWideModalFrontComponent({ name: null })).toBe(false);
    expect(isOrbivaWideModalFrontComponent(undefined)).toBe(false);
  });

  it('keeps the modal and stage markers working on wide names', () => {
    expect(
      isOrbivaModalFrontComponent({ name: 'mark-lost-form:wide:modal' }),
    ).toBe(true);
    expect(
      isOrbivaStageAwareFrontComponent({
        name: 'register-sale-form:stage:wide:modal',
      }),
    ).toBe(true);
    expect(
      isOrbivaStageAwareFrontComponent({ name: 'mark-lost-form:wide:modal' }),
    ).toBe(false);
  });
});
