import { styled } from '@linaria/react';
import { useStore } from 'jotai';
import { type MouseEvent } from 'react';
import { isDefined } from 'twenty-shared/utils';
import { IconCalendarEvent } from 'twenty-ui/icon';

import { frontComponentsSelector } from '@/front-components/states/frontComponentsSelector';
import { ORBIVA_NEXT_STEP_FORM_UNIVERSAL_IDENTIFIER } from '@/orbiva/deal-forms/utils/getOrbivaDealStatusForm';
import { isOrbivaModalFrontComponent } from '@/orbiva/deal-forms/utils/isOrbivaModalFrontComponent';
import { openOrbivaFrontComponentModal } from '@/orbiva/deal-forms/utils/openOrbivaFrontComponentModal';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

// Action row of the approved card (Leads.dc.html): top rule, 44px icon buttons pulled in by
// a negative margin so the row reads 32px tall.
const StyledQuickActions = styled.div`
  border-top: 1px solid var(--orbiva-border);
  display: flex;
  gap: 4px;
  margin: 4px 14px 0;
  padding: 10px 0 14px;
`;

const StyledQuickActionButton = styled.button`
  align-items: center;
  background: transparent;
  border: 0;
  border-radius: var(--orbiva-radius-control);
  color: var(--orbiva-muted);
  cursor: pointer;
  display: flex;
  height: 44px;
  justify-content: center;
  margin: -6px -4px;
  padding: 0;
  width: 44px;

  &:hover {
    background: var(--orbiva-neutral-soft);
    color: var(--orbiva-ink);
  }

  &:focus-visible {
    outline: 2px solid var(--orbiva-primary);
    outline-offset: -2px;
  }
`;

type OrbivaDealCardQuickActionsProps = {
  recordId: string;
  recordName: string;
};

// Quick actions of a funnel card. Only the next step form exists in the orbiva-base app, so
// only "Agendar" is offered: the board's chat and call buttons need the contact's phone and a
// Conversas deep link, and its "Criar tarefa" is this same form (it creates the dated task).
// A button inside the card neither opens the record (click stops here) nor starts a drag
// (the board's drag sensor ignores buttons).
export const OrbivaDealCardQuickActions = ({
  recordId,
  recordName,
}: OrbivaDealCardQuickActionsProps) => {
  const store = useStore();
  const frontComponents = useAtomStateValue(frontComponentsSelector);

  const nextStepForm = frontComponents.find(
    (component) =>
      component.universalIdentifier ===
      ORBIVA_NEXT_STEP_FORM_UNIVERSAL_IDENTIFIER,
  );

  // Without the app, or with a version whose form is not a modal, there is nothing to open.
  if (!isDefined(nextStepForm) || !isOrbivaModalFrontComponent(nextStepForm)) {
    return null;
  }

  const handleScheduleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    openOrbivaFrontComponentModal({
      store,
      frontComponentId: nextStepForm.id,
      objectNameSingular: 'opportunity',
      recordId,
    });
  };

  return (
    <StyledQuickActions data-dnd-drag-disable>
      <StyledQuickActionButton
        type="button"
        aria-label={`Agendar próximo passo com ${recordName}`}
        title="Agendar próximo passo"
        onClick={handleScheduleClick}
      >
        <IconCalendarEvent size={18} stroke={1.8} aria-hidden />
      </StyledQuickActionButton>
    </StyledQuickActions>
  );
};
