import { styled } from '@linaria/react';
import { useContext } from 'react';
import { FieldMetadataType } from '~/generated-metadata/graphql';
import { isDefined } from 'twenty-shared/utils';

import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { RecordBoardContext } from '@/object-record/record-board/contexts/RecordBoardContext';
import { useOrbivaBoardColumnTotals } from '@/orbiva/leads-bar/hooks/useOrbivaBoardColumnTotals';
import {
  formatOrbivaLeadCount,
  formatOrbivaMoney,
} from '@/orbiva/leads-bar/utils/formatOrbivaMoney';

// Under the stage name, 13px in the muted tone that reads on the column tint (5.4:1).
// orbiva-board.css hides Twenty's aggregate button when this line is present.
const StyledSummary = styled.span`
  color: var(--orbiva-muted-on-tint);
  font-family: var(--orbiva-font-body);
  font-size: var(--orbiva-font-size-13);
  font-weight: 400;
  white-space: nowrap;
`;

const OrbivaBoardColumnSummaryLine = ({
  objectMetadataItem,
  groupByFieldMetadataItem,
  amountFieldMetadataItem,
  groupValue,
}: {
  objectMetadataItem: EnrichedObjectMetadataItem;
  groupByFieldMetadataItem: FieldMetadataItem;
  amountFieldMetadataItem: FieldMetadataItem;
  groupValue: string | null;
}) => {
  const totals = useOrbivaBoardColumnTotals({
    objectMetadataItem,
    groupByFieldMetadataItem,
    amountFieldMetadataItem,
    groupValue,
  });

  if (totals === null) {
    return null;
  }

  return (
    <StyledSummary data-orbiva-column-summary>
      {`${formatOrbivaLeadCount(totals.count)} · ${formatOrbivaMoney(
        totals.amountMicros,
        (
          amountFieldMetadataItem.defaultValue as {
            currencyCode?: string;
          } | null
        )?.currencyCode,
      )}`}
    </StyledSummary>
  );
};

// Leads board column header: "7 leads · R$ 4.130" (Leads.dc.html). Only on the opportunity
// board with a readable currency amount; other boards keep Twenty's aggregate.
export const OrbivaBoardColumnSummary = ({
  groupValue,
}: {
  groupValue: string | null | undefined;
}) => {
  const { objectMetadataItem, selectFieldMetadataItem } =
    useContext(RecordBoardContext);
  const amountFieldMetadataItem = objectMetadataItem.readableFields.find(
    (field) =>
      field.name === 'amount' && field.type === FieldMetadataType.CURRENCY,
  );

  if (
    objectMetadataItem.nameSingular !== 'opportunity' ||
    !isDefined(selectFieldMetadataItem) ||
    !isDefined(amountFieldMetadataItem)
  ) {
    return null;
  }

  return (
    <OrbivaBoardColumnSummaryLine
      objectMetadataItem={objectMetadataItem}
      groupByFieldMetadataItem={selectFieldMetadataItem}
      amountFieldMetadataItem={amountFieldMetadataItem}
      groupValue={groupValue ?? null}
    />
  );
};
