import { isDefined } from 'twenty-shared/utils';

import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { useRecordIndexGroupsAggregatesGroupBy } from '@/object-record/record-index/hooks/useRecordIndexGroupsAggregatesGroupBy';
import { type RecordIndexGroupByQueryResult } from '@/object-record/record-index/types/RecordIndexGroupByQueryResult';
import { turnRecordIndexGroupByAggregateQueryResultIntoRecordAggregateValueByGroupValue } from '@/object-record/record-index/utils/turnRecordIndexGroupByAggregateQueryResultIntoRecordAggregateValueByGroupValue';
import { AggregateOperations } from '~/generated-metadata/graphql';

const valueFor = (
  objectMetadataItem: EnrichedObjectMetadataItem,
  data: unknown,
  recordAggregateGqlField: string,
  groupValue: string | null,
): number | null => {
  if (!isDefined(data)) {
    return null;
  }

  const { recordAggregateValueByGroupValueArray } =
    turnRecordIndexGroupByAggregateQueryResultIntoRecordAggregateValueByGroupValue(
      {
        objectMetadataItem,
        queryResult: data as RecordIndexGroupByQueryResult,
        recordAggregateGqlField,
      },
    );
  const found = recordAggregateValueByGroupValueArray.find(
    (entry) => (entry.recordGroupValue ?? null) === groupValue,
  );
  const value = Number(found?.recordAggregateValue ?? 0);

  return Number.isFinite(value) ? value : 0;
};

// Count and summed deal value of one board column ("7 leads · R$ 4.130"), with the board's
// own filters (the upstream group-by hook, once per operation). Every column asks the same
// two queries, which Apollo answers once; they are refetched with the board's aggregates.
// Twenty's column aggregate shows a single operation, abbreviated.
export const useOrbivaBoardColumnTotals = ({
  objectMetadataItem,
  groupByFieldMetadataItem,
  amountFieldMetadataItem,
  groupValue,
}: {
  objectMetadataItem: EnrichedObjectMetadataItem;
  groupByFieldMetadataItem: FieldMetadataItem;
  amountFieldMetadataItem: FieldMetadataItem;
  groupValue: string | null;
}): { count: number; amountMicros: number } | null => {
  const countQuery = useRecordIndexGroupsAggregatesGroupBy({
    objectMetadataItem,
    groupByFieldMetadataItem,
    recordIndexGroupAggregateFieldMetadataItem: null,
    recordIndexGroupAggregateOperation: AggregateOperations.COUNT,
  });
  const sumQuery = useRecordIndexGroupsAggregatesGroupBy({
    objectMetadataItem,
    groupByFieldMetadataItem,
    recordIndexGroupAggregateFieldMetadataItem: amountFieldMetadataItem,
    recordIndexGroupAggregateOperation: AggregateOperations.SUM,
  });

  const name = amountFieldMetadataItem.name;
  const count = valueFor(
    objectMetadataItem,
    countQuery.data,
    'totalCount',
    groupValue,
  );
  const amountMicros = valueFor(
    objectMetadataItem,
    sumQuery.data,
    `sum${name[0].toUpperCase()}${name.slice(1)}AmountMicros`,
    groupValue,
  );

  return count === null || amountMicros === null
    ? null
    : { count, amountMicros };
};
