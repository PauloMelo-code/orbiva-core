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

const AMOUNT_COUNT_AND_SUM: RecordGqlFieldsAggregate = {
  amount: [AggregateOperations.COUNT, AggregateOperations.SUM],
};

// "25 leads abertos · R$ 13.300 em negociação": the deals the board shows (same filters and
// columns) that are still open (orbiva-base dealStatus OPEN; without that field, all of them).
export const OrbivaLeadsSummary = () => {
  const { objectMetadataItem } = useRecordIndexContextOrThrow();
  const { combinedFilters } = useRecordIndexGroupCommonQueryVariables();
  const hasDealStatus = objectMetadataItem.readableFields.some(
    (field) => field.name === 'dealStatus',
  );
  const amountField = objectMetadataItem.readableFields.find(
    (field) => field.name === 'amount',
  );

  const { data, loading } = useAggregateRecords<{
    amount: { COUNT?: number; SUM?: number };
  }>({
    objectNameSingular: objectMetadataItem.nameSingular,
    filter: combineFilters([
      combinedFilters,
      hasDealStatus ? { dealStatus: { eq: 'OPEN' } } : {},
    ]),
    recordGqlFieldsAggregate: AMOUNT_COUNT_AND_SUM,
    skip: !isDefined(amountField),
  });

  const count = Number(data?.amount?.COUNT);
  const sumMicros = Number(data?.amount?.SUM ?? 0);

  if (loading || !Number.isFinite(count)) {
    return null;
  }

  const currencyCode = (
    amountField?.defaultValue as { currencyCode?: string } | null
  )?.currencyCode;

  return (
    <StyledSummary data-orbiva-leads-summary>
      {`${formatOrbivaLeadCount(count)}${hasDealStatus ? (count === 1 ? ' aberto' : ' abertos') : ''} · ${formatOrbivaMoney(
        Number.isFinite(sumMicros) ? sumMicros : 0,
        currencyCode,
      )} em negociação`}
    </StyledSummary>
  );
};
