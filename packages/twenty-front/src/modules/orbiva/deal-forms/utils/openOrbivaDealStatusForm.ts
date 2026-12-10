import type { Store } from 'jotai/vanilla/store';
import {
  buildFrontComponentStorageNamespace,
  setFrontComponentStorageItem,
} from 'twenty-front-component-renderer';
import { isDefined } from 'twenty-shared/utils';

import { currentUserState } from '@/auth/states/currentUserState';
import { frontComponentsSelector } from '@/front-components/states/frontComponentsSelector';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import {
  getLastOptionValue,
  getOrbivaDealFormStageStorageKey,
  getOrbivaDealStatusForm,
} from '@/orbiva/deal-forms/utils/getOrbivaDealStatusForm';
import {
  isOrbivaModalFrontComponent,
  isOrbivaStageAwareFrontComponent,
} from '@/orbiva/deal-forms/utils/isOrbivaModalFrontComponent';
import { openOrbivaFrontComponentModal } from '@/orbiva/deal-forms/utils/openOrbivaFrontComponentModal';

// Setting a deal to WON or LOST from a field or a board column, or dropping it on the funnel's
// last stage (`fieldOptions` = the board's stage options), opens the app form that collects
// what the server rules require, instead of sending an update they would refuse.
// Returns true when the change was handed to the form: the caller must not save it.
// Without the app, or with an app version whose form is not a modal, the update is sent as
// before and the server decides.
export const openOrbivaDealStatusForm = ({
  store,
  objectNameSingular,
  recordId,
  fieldName,
  value,
  fieldOptions,
}: {
  store: Store;
  objectNameSingular: string;
  recordId: string;
  fieldName: string;
  value: unknown;
  fieldOptions?: { value: string; label: string; position: number }[] | null;
}): boolean => {
  const record = store.get(recordStoreFamilyState.atomFamily(recordId));

  // Moving a card inside its own column is not a change.
  if (isDefined(record) && record[fieldName] === value) {
    return false;
  }

  const form = getOrbivaDealStatusForm({
    objectNameSingular,
    fieldName,
    value,
    lastStageValue: getLastOptionValue(fieldOptions),
  });

  if (form === null) {
    return false;
  }

  const frontComponent = store
    .get(frontComponentsSelector.atom)
    .find(
      (component) =>
        component.universalIdentifier === form.universalIdentifier,
    );

  if (
    !isDefined(frontComponent) ||
    !isOrbivaModalFrontComponent(frontComponent)
  ) {
    return false;
  }

  if (isDefined(form.stage)) {
    const userId = store.get(currentUserState.atom)?.id;

    // An older sale form would not save the stage: let the drop move the card as before.
    if (!isDefined(userId) || !isOrbivaStageAwareFrontComponent(frontComponent)) {
      return false;
    }

    const stageLabel =
      fieldOptions?.find((option) => option.value === form.stage?.value)
        ?.label ?? form.stage.value;

    // Read by the form when it starts (device storage the SDK shares with the app).
    setFrontComponentStorageItem({
      namespace: buildFrontComponentStorageNamespace({
        applicationId: frontComponent.applicationId,
        userId,
      }),
      storageType: 'sessionStorage',
      key: getOrbivaDealFormStageStorageKey(recordId),
      serializedValue: JSON.stringify({ ...form.stage, label: stageLabel }),
    });
  }

  openOrbivaFrontComponentModal({
    store,
    frontComponentId: frontComponent.id,
    objectNameSingular,
    recordId,
  });

  return true;
};
