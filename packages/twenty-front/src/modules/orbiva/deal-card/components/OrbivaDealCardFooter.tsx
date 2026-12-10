import { styled } from '@linaria/react';
import { useContext } from 'react';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { RecordBoardContext } from '@/object-record/record-board/contexts/RecordBoardContext';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { OrbivaDealCardQuickActions } from '@/orbiva/deal-card/components/OrbivaDealCardQuickActions';
import { formatOrbivaNextStep } from '@/orbiva/deal-card/utils/formatOrbivaNextStep';
import {
  getOrbivaDealCardTitle,
  getOrbivaFullName,
} from '@/orbiva/deal-card/utils/getOrbivaDealCardTitle';
import { getOrbivaDealCardWarning } from '@/orbiva/deal-card/utils/getOrbivaDealCardWarning';
import { getOrbivaPhoneHref } from '@/orbiva/deal-card/utils/getOrbivaPhoneHref';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

// 14px in, as the card title; the board's warning line is 13/600 in the danger red
// (6.6:1 on the light card, 6.5:1 on the dark one); the next step 13px muted (5.3:1).
const StyledWarning = styled.div`
  color: var(--orbiva-danger);
  font-size: var(--orbiva-font-size-13);
  font-weight: 600;
  padding: 0 14px 10px;
`;

const StyledNextStep = styled.div`
  color: var(--orbiva-muted);
  font-size: var(--orbiva-font-size-13);
  padding: 0 14px 10px;
`;

type OrbivaDealCardFooterProps = {
  recordId: string;
};

// Under a funnel card, from data already loaded with the card (no query of its own): the
// warning ("Sem próximo passo" / "Parado há N dias") or, without one, the next step: its title
// (orbiva-base nextStepTitle, when filled) and when it is due; then the quick actions.
export const OrbivaDealCardFooter = ({ recordId }: OrbivaDealCardFooterProps) => {
  const { objectMetadataItem } = useContext(RecordBoardContext);
  const record = useAtomFamilyStateValue(recordStoreFamilyState, recordId);
  const currentWorkspaceMember = useAtomStateValue(currentWorkspaceMemberState);
  const objectNameSingular = objectMetadataItem?.nameSingular ?? '';

  if (objectNameSingular !== 'opportunity') {
    return null;
  }

  const now = new Date();
  const warning = getOrbivaDealCardWarning({
    objectNameSingular,
    dealStatus: record?.dealStatus,
    updatedAt: record?.updatedAt,
    nextStepAt: record?.nextStepAt,
    now,
  });
  const timeZone = currentWorkspaceMember?.timeZone;
  const nextStep =
    warning === null
      ? formatOrbivaNextStep({
          nextStepAt: record?.nextStepAt,
          now,
          timeZone:
            typeof timeZone === 'string' && timeZone !== 'system'
              ? timeZone
              : undefined,
        })
      : null;
  const contact = record?.pointOfContact as
    | { name?: unknown; phones?: unknown }
    | null
    | undefined;
  const { title } = getOrbivaDealCardTitle({
    dealName: typeof record?.name === 'string' ? record.name : '',
    personName: getOrbivaFullName(contact?.name),
  });

  return (
    <>
      {warning !== null && <StyledWarning>{warning}</StyledWarning>}
      {nextStep !== null && (
        <StyledNextStep data-orbiva-next-step>
          {typeof record?.nextStepTitle === 'string' &&
          record.nextStepTitle.trim() !== ''
            ? `${record.nextStepTitle.trim()} · ${nextStep}`
            : `Próximo passo ${nextStep}`}
        </StyledNextStep>
      )}
      <OrbivaDealCardQuickActions
        recordId={recordId}
        recordName={title}
        phoneHref={getOrbivaPhoneHref(contact?.phones)}
      />
    </>
  );
};
