import { styled } from '@linaria/react';
import { useContext } from 'react';
import { themeCssVariables } from 'twenty-ui/theme';

import { RecordBoardContext } from '@/object-record/record-board/contexts/RecordBoardContext';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { getOrbivaDealCardWarning } from '@/orbiva/deal-card/utils/getOrbivaDealCardWarning';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';

// Same left inset as the card body (RecordCardBodyContainer). The tag red reads 5:1 on the
// card in the light theme.
const StyledFooter = styled.div`
  color: ${themeCssVariables.tag.text.red};
  font-size: ${themeCssVariables.font.size.sm};
  font-weight: ${themeCssVariables.font.weight.medium};
  padding: 0 ${themeCssVariables.spacing[2]} ${themeCssVariables.spacing[2]}
    10px;
`;

type OrbivaDealCardFooterProps = {
  recordId: string;
};

// "Sem próximo passo" / "Parado há N dias" under a funnel card, from data already loaded with
// the card (no query of its own).
export const OrbivaDealCardFooter = ({ recordId }: OrbivaDealCardFooterProps) => {
  const { objectMetadataItem } = useContext(RecordBoardContext);
  const record = useAtomFamilyStateValue(recordStoreFamilyState, recordId);

  const warning = getOrbivaDealCardWarning({
    objectNameSingular: objectMetadataItem?.nameSingular ?? '',
    dealStatus: record?.dealStatus,
    updatedAt: record?.updatedAt,
    nextStepAt: record?.nextStepAt,
    now: new Date(),
  });

  if (warning === null) {
    return null;
  }

  return <StyledFooter>{warning}</StyledFooter>;
};
