import { useContext } from 'react';

import { RecordBoardContext } from '@/object-record/record-board/contexts/RecordBoardContext';
import { RecordBoardCardContext } from '@/object-record/record-board/record-board-card/contexts/RecordBoardCardContext';

// For CurrencyDisplay: on a funnel card the value reads in full, as on the board ("R$ 1.340",
// cents only when there are any), whatever the field's own short/full setting. Elsewhere
// (tables, record pages) null, so the field setting applies. Editing is untouched.
export const useOrbivaDealCardCurrencyFormat = (
  amount: number | null,
): { format: 'full'; decimals: number } | null => {
  // Both contexts default to an empty object outside a board card.
  const recordId = useContext(RecordBoardCardContext)?.recordId;
  const objectMetadataItem = useContext(RecordBoardContext)?.objectMetadataItem;

  if (
    recordId === undefined ||
    objectMetadataItem?.nameSingular !== 'opportunity'
  ) {
    return null;
  }

  return {
    format: 'full',
    decimals: amount !== null && !Number.isInteger(amount) ? 2 : 0,
  };
};
