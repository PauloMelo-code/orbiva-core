import { type ReactNode } from 'react';

import { commandMenuItemsSelector } from '@/command-menu-item/states/commandMenuItemsSelector';
import { frontComponentsSelector } from '@/front-components/states/frontComponentsSelector';
import { OrbivaFrontComponentModal } from '@/orbiva/deal-forms/components/OrbivaFrontComponentModal';
import { OrbivaFrontComponentModalStatus } from '@/orbiva/deal-forms/components/OrbivaFrontComponentModalStatus';
import { type OrbivaFrontComponentFallbacks } from '@/orbiva/deal-forms/types/OrbivaFrontComponentFallbacks';
import {
  isOrbivaModalFrontComponent,
  isOrbivaWideModalFrontComponent,
} from '@/orbiva/deal-forms/utils/isOrbivaModalFrontComponent';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

type OrbivaFrontComponentPresentationProps = {
  commandMenuItemId: string;
  frontComponentId: string;
  children: (fallbacks: OrbivaFrontComponentFallbacks) => ReactNode;
};

// The modal never stays an empty white box: each request the renderer makes can take seconds on
// a busy server, and a failed metadata or token request would otherwise leave it blank for good.
const ORBIVA_MODAL_FALLBACKS: OrbivaFrontComponentFallbacks = {
  loadingFallback: <OrbivaFrontComponentModalStatus status="loading" />,
  unavailableFallback: <OrbivaFrontComponentModalStatus status="failed" />,
  errorFallback: <OrbivaFrontComponentModalStatus status="failed" />,
};

// A front component mounted by the command runner is headless, unless it asks for the
// Orbiva modal (see isOrbivaModalFrontComponent).
export const OrbivaFrontComponentPresentation = ({
  commandMenuItemId,
  frontComponentId,
  children,
}: OrbivaFrontComponentPresentationProps) => {
  const frontComponents = useAtomStateValue(frontComponentsSelector);
  const commandMenuItems = useAtomStateValue(commandMenuItemsSelector);

  const frontComponent = frontComponents.find(
    (component) => component.id === frontComponentId,
  );

  if (!isOrbivaModalFrontComponent(frontComponent)) {
    return <>{children({})}</>;
  }

  const label =
    commandMenuItems.find((item) => item.frontComponentId === frontComponentId)
      ?.label ?? 'Formulário';

  return (
    <OrbivaFrontComponentModal
      commandMenuItemId={commandMenuItemId}
      label={label}
      isWide={isOrbivaWideModalFrontComponent(frontComponent)}
    >
      {children(ORBIVA_MODAL_FALLBACKS)}
    </OrbivaFrontComponentModal>
  );
};
