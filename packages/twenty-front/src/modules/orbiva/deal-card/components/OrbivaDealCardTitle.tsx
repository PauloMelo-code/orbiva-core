import { styled } from '@linaria/react';
import { useContext } from 'react';

import { RecordBoardContext } from '@/object-record/record-board/contexts/RecordBoardContext';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import {
  getOrbivaDealCardTitle,
  getOrbivaFullName,
} from '@/orbiva/deal-card/utils/getOrbivaDealCardTitle';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';

// Second line of the card (Leads.dc.html "Lente com filtro"): 14px secondary text, 13:1.
const StyledSubtitle = styled.div`
  color: var(--orbiva-text2);
  font-size: var(--orbiva-font-size-14);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const getTitle = (record: ObjectRecord) =>
  getOrbivaDealCardTitle({
    dealName: typeof record.name === 'string' ? record.name : '',
    personName: getOrbivaFullName(
      (record.pointOfContact as { name?: unknown } | null | undefined)?.name,
    ),
  });

// For the card's RecordChip: on an opportunity the link reads the contact's name (the deal is
// still what it opens) and has no letter avatar, as on the board.
export const getOrbivaDealCardChipProps = ({
  record,
  objectNameSingular,
}: {
  record: ObjectRecord;
  objectNameSingular: string;
}): { record: ObjectRecord; isIconHidden?: boolean } =>
  objectNameSingular === 'opportunity'
    ? { record: { ...record, name: getTitle(record).title }, isIconHidden: true }
    : { record };

// Deal name under the contact's name, when the card is titled by the contact.
export const OrbivaDealCardSubtitle = ({ recordId }: { recordId: string }) => {
  const { objectMetadataItem } = useContext(RecordBoardContext);
  const record = useAtomFamilyStateValue(recordStoreFamilyState, recordId);

  if (objectMetadataItem?.nameSingular !== 'opportunity' || !record) {
    return null;
  }

  const { subtitle } = getTitle(record);

  return subtitle === null ? null : (
    <StyledSubtitle data-orbiva-deal-subtitle>{subtitle}</StyledSubtitle>
  );
};
