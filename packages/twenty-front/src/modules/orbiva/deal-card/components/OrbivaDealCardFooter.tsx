import { styled } from '@linaria/react';
import { useContext } from 'react';

import { RecordBoardContext } from '@/object-record/record-board/contexts/RecordBoardContext';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { OrbivaDealCardQuickActions } from '@/orbiva/deal-card/components/OrbivaDealCardQuickActions';
import { getOrbivaDealCardWarning } from '@/orbiva/deal-card/utils/getOrbivaDealCardWarning';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';

// 14px in, as the card title; the board's warning line is 13/600 in the danger red
// (6.6:1 on the light card, 6.5:1 on the dark one).
const StyledWarning = styled.div`
  color: var(--orbiva-danger);
  font-size: var(--orbiva-font-size-13);
  font-weight: 600;
  padding: 0 14px 10px;
`;

type OrbivaDealCardFooterProps = {
  recordId: string;
};

// Under a funnel card: "Sem próximo passo" / "Parado há N dias" from data already loaded with
// the card (no query of its own), then the quick actions.
export const OrbivaDealCardFooter = ({ recordId }: OrbivaDealCardFooterProps) => {
  const { objectMetadataItem } = useContext(RecordBoardContext);
  const record = useAtomFamilyStateValue(recordStoreFamilyState, recordId);
  const objectNameSingular = objectMetadataItem?.nameSingular ?? '';

  if (objectNameSingular !== 'opportunity') {
    return null;
  }

  const warning = getOrbivaDealCardWarning({
    objectNameSingular,
    dealStatus: record?.dealStatus,
    updatedAt: record?.updatedAt,
    nextStepAt: record?.nextStepAt,
    now: new Date(),
  });

  const recordName = typeof record?.name === 'string' ? record.name : '';

  return (
    <>
      {warning !== null && <StyledWarning>{warning}</StyledWarning>}
      <OrbivaDealCardQuickActions recordId={recordId} recordName={recordName} />
    </>
  );
};
