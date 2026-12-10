// A front component asks to be shown in a centred modal instead of the side panel by
// ending its manifest `name` with this suffix. `name` is free text the SDK already sends
// to the host (it is in the command menu item fragment), so apps need no SDK change.
export const ORBIVA_MODAL_FRONT_COMPONENT_NAME_SUFFIX = ':modal';

// A sale form that also saves the stage left by a drop on the funnel's last stage says so with
// this token before the suffix (`register-sale-form:stage:modal`). An older form without it
// would record the sale and leave the stage behind, frozen by the closed-deal rule.
export const ORBIVA_STAGE_AWARE_FRONT_COMPONENT_NAME_TOKEN = ':stage:';

// A modal that needs the wide frame (two-column forms) says so with this token before the
// suffix (`mark-lost-form:wide:modal`, `register-sale-form:stage:wide:modal`); without it
// the modal gets the default frame.
export const ORBIVA_WIDE_MODAL_FRONT_COMPONENT_NAME_TOKEN = ':wide:';

export const isOrbivaModalFrontComponent = (
  frontComponent: { name?: string | null } | null | undefined,
): boolean =>
  frontComponent?.name?.endsWith(ORBIVA_MODAL_FRONT_COMPONENT_NAME_SUFFIX) ===
  true;

export const isOrbivaStageAwareFrontComponent = (
  frontComponent: { name?: string | null } | null | undefined,
): boolean =>
  isOrbivaModalFrontComponent(frontComponent) &&
  frontComponent?.name?.includes(
    ORBIVA_STAGE_AWARE_FRONT_COMPONENT_NAME_TOKEN,
  ) === true;

export const isOrbivaWideModalFrontComponent = (
  frontComponent: { name?: string | null } | null | undefined,
): boolean =>
  isOrbivaModalFrontComponent(frontComponent) &&
  frontComponent?.name?.includes(
    ORBIVA_WIDE_MODAL_FRONT_COMPONENT_NAME_TOKEN,
  ) === true;
