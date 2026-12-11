import { styled } from '@linaria/react';
import { combineFilters, isDefined } from 'twenty-shared/utils';

import { useAggregateRecords } from '@/object-record/hooks/useAggregateRecords';
import { type RecordGqlFieldsAggregate } from '@/object-record/graphql/types/RecordGqlFieldsAggregate';
import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { useRecordIndexGroupCommonQueryVariables } from '@/object-record/record-index/hooks/useRecordIndexGroupCommonQueryVariables';
import {
  formatOrbivaLeadCount,
  formatOrbivaMoney,
} from '@/orbiva/leads-bar/utils/formatOrbivaMoney';
import { AggregateOperations } from '~/generated-metadata/graphql';

// Right end of the bar, 14px in the secondary text tone (11:1 on the page colour).
const StyledSummary = styled.span`
  color: var(--orbiva-text2);
  font-family: var(--orbiva-font-body);
  font-size: var(--orbiva-font-size-14);
  margin-left: auto;
  white-space: nowrap;
`;

const AMOUNT_COUNT: RecordGqlFieldsAggregate = {
  amount: [AggregateOperations.COUNT],
};
const AMOUNT_SUM: RecordGqlFieldsAggregate = {
  amount: [AggregateOperations.SUM],
};

// "25 leads · R$ 13.300 em negociação", as the approved board reads: the count is every deal
// the board shows (same filters and columns, so it equals the sum of the column counts) and the
// value is what is still in negotiation, the open deals among them (orbiva-base dealStatus
// OPEN; without that field, all of them).
export const OrbivaLeadsSummary = () => {
  const { objectMetadataItem } = useRecordIndexContextOrThrow();
  const { combinedFilters } = useRecordIndexGroupCommonQueryVariables();
  const hasDealStatus = objectMetadataItem.readableFields.some(
    (field) => field.name === 'dealStatus',
  );
  const amountField = objectMetadataItem.readableFields.find(
    (field) => field.name === 'amount',
  );

  const countQuery = useAggregateRecords<{ amount: { COUNT?: number } }>({
    objectNameSingular: objectMetadataItem.nameSingular,
    filter: combinedFilters,
    recordGqlFieldsAggregate: AMOUNT_COUNT,
    skip: !isDefined(amountField),
  });
  const sumQuery = useAggregateRecords<{ amount: { SUM?: number } }>({
    objectNameSingular: objectMetadataItem.nameSingular,
    filter: combineFilters([
      combinedFilters,
      hasDealStatus ? { dealStatus: { eq: 'OPEN' } } : {},
    ]),
    recordGqlFieldsAggregate: AMOUNT_SUM,
    skip: !isDefined(amountField),
  });

  const count = Number(countQuery.data?.amount?.COUNT);
  const sumMicros = Number(sumQuery.data?.amount?.SUM ?? 0);

  if (countQuery.loading || sumQuery.loading || !Number.isFinite(count)) {
    return null;
  }

  const currencyCode = (
    amountField?.defaultValue as { currencyCode?: string } | null
  )?.currencyCode;

  return (
    <StyledSummary data-orbiva-leads-summary>
      {`${formatOrbivaLeadCount(count)} · ${formatOrbivaMoney(
        Number.isFinite(sumMicros) ? sumMicros : 0,
        currencyCode,
      )} em negociação`}
    </StyledSummary>
  );
};
