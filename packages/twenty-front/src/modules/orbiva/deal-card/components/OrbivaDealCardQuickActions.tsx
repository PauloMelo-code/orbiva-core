import { styled } from '@linaria/react';
import { useStore } from 'jotai';
import { type MouseEvent, type ReactNode } from 'react';
import { StandardObjectNameSingular } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { IconCalendarEvent, IconPhone, IconSquareCheck } from 'twenty-ui/icon';

import { useCreateActivityForTargetRecord } from '@/activities/hooks/useCreateActivityForTargetRecord';
import { frontComponentsSelector } from '@/front-components/states/frontComponentsSelector';
import { ORBIVA_NEXT_STEP_FORM_UNIVERSAL_IDENTIFIER } from '@/orbiva/deal-forms/utils/getOrbivaDealStatusForm';
import { isOrbivaModalFrontComponent } from '@/orbiva/deal-forms/utils/isOrbivaModalFrontComponent';
import { openOrbivaFrontComponentModal } from '@/orbiva/deal-forms/utils/openOrbivaFrontComponentModal';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

// Action row of the approved card (Leads.dc.html): top rule, 44px icon buttons pulled in by a
// negative margin so the row reads 32px tall, icons in the muted tone (5.3:1 on the card).
const StyledQuickActions = styled.div`
  border-top: 1px solid var(--orbiva-border);
  display: flex;
  gap: 4px;
  margin: 4px 14px 0;
  padding: 10px 0 14px;
`;

const StyledIconButton = styled.button`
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
  width: 44px;

  &:hover {
    background: var(--orbiva-primary-soft);
    color: var(--orbiva-primary-text);
  }

  &:focus-visible {
    outline: 2px solid var(--orbiva-primary);
    outline-offset: -2px;
  }
`;

type ActionProps = {
  label: string;
  icon: ReactNode;
  onClick: () => void;
};

// A button inside the card neither opens the record (click stops here) nor starts a drag
// (the board's drag sensor ignores buttons).
const QuickActionButton = ({ label, icon, onClick }: ActionProps) => (
  <StyledIconButton
    type="button"
    aria-label={label}
    title={label}
    onClick={(event: MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      onClick();
    }}
  >
    {icon}
  </StyledIconButton>
);

type OrbivaDealCardQuickActionsProps = {
  recordId: string;
  recordName: string;
  phoneHref: string | null;
};

// The board's card actions that have a real target today: call the contact (tel: link, when
// the contact has a phone), schedule the next step (orbiva-base next-step form, when installed
// as a modal) and create a task on the deal (Twenty's task panel, when allowed). "Abrir
// conversa" is left out: Conversas has no address that opens one contact's conversation.
export const OrbivaDealCardQuickActions = ({
  recordId,
  recordName,
  phoneHref,
}: OrbivaDealCardQuickActionsProps) => {
  const store = useStore();
  const frontComponents = useAtomStateValue(frontComponentsSelector);
  const { canCreateActivity, createActivity } = useCreateActivityForTargetRecord(
    {
      targetRecord: { id: recordId, targetObjectNameSingular: 'opportunity' },
      activityObjectNameSingular: StandardObjectNameSingular.Task,
    },
  );

  const nextStepForm = frontComponents.find(
    (component) =>
      component.universalIdentifier ===
      ORBIVA_NEXT_STEP_FORM_UNIVERSAL_IDENTIFIER,
  );
  const canScheduleNextStep =
    isDefined(nextStepForm) && isOrbivaModalFrontComponent(nextStepForm);

  if (!isDefined(phoneHref) && !canScheduleNextStep && !canCreateActivity) {
    return null;
  }

  return (
    <StyledQuickActions data-dnd-drag-disable data-orbiva-deal-actions>
      {isDefined(phoneHref) && (
        <QuickActionButton
          label={`Ligar para ${recordName}`}
          icon={<IconPhone size={18} stroke={1.8} aria-hidden />}
          onClick={() => window.location.assign(phoneHref)}
        />
      )}
      {canScheduleNextStep && isDefined(nextStepForm) && (
        <QuickActionButton
          label={`Agendar próximo passo com ${recordName}`}
          icon={<IconCalendarEvent size={18} stroke={1.8} aria-hidden />}
          onClick={() =>
            openOrbivaFrontComponentModal({
              store,
              frontComponentId: nextStepForm.id,
              objectNameSingular: 'opportunity',
              recordId,
            })
          }
        />
      )}
      {canCreateActivity && (
        <QuickActionButton
          label={`Criar tarefa para ${recordName}`}
          icon={<IconSquareCheck size={18} stroke={1.8} aria-hidden />}
          onClick={() => void createActivity()}
        />
      )}
    </StyledQuickActions>
  );
};
