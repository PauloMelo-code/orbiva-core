import type { Store } from 'jotai/vanilla/store';
import { isDefined } from 'twenty-shared/utils';

import { frontComponentsSelector } from '@/front-components/states/frontComponentsSelector';
import { isOrbivaModalFrontComponent } from '@/orbiva/deal-forms/utils/isOrbivaModalFrontComponent';
import { openOrbivaFrontComponentModal } from '@/orbiva/deal-forms/utils/openOrbivaFrontComponentModal';

// A front component opened from another one (openSidePanelPage ViewFrontComponent: "Definir
// próximo passo" and "Registrar resultado" in Minhas pendências, "Agendar" in Conversas) gets
// the centred modal too when its name asks for it (`:modal`) and it is opened for one record,
// as a command click does. Returns false to let the side panel open it as before.
export const openOrbivaModalFrontComponentFromPage = ({
  store,
  frontComponentId,
  objectNameSingular,
  selectedRecordIds,
}: {
  store: Store;
  frontComponentId: string;
  objectNameSingular?: string | null;
  selectedRecordIds?: string[] | null;
}): boolean => {
  const frontComponent = store
    .get(frontComponentsSelector.atom)
    .find(
      (component) =>
        component.id === frontComponentId ||
        component.universalIdentifier === frontComponentId,
    );

  if (
    !isDefined(frontComponent) ||
    !isOrbivaModalFrontComponent(frontComponent) ||
    !isDefined(objectNameSingular) ||
    selectedRecordIds?.length !== 1
  ) {
    return false;
  }

  openOrbivaFrontComponentModal({
    store,
    frontComponentId: frontComponent.id,
    objectNameSingular,
    recordId: selectedRecordIds[0],
  });

  return true;
};
