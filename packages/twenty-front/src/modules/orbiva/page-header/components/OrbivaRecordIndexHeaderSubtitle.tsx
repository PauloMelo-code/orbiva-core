import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { recordIndexViewTypeState } from '@/object-record/record-index/states/recordIndexViewTypeState';
import { OrbivaPageHeaderSubtitle } from '@/orbiva/page-header/components/OrbivaPageHeaderSubtitle';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { ViewType } from '@/views/types/ViewType';

// Leads board subtitle (Leads.dc.html), only while the funnel is shown as a board.
export const OrbivaRecordIndexHeaderSubtitle = () => {
  const { objectMetadataItem } = useRecordIndexContextOrThrow();
  const recordIndexViewType = useAtomComponentStateValue(
    recordIndexViewTypeState,
  );

  return (
    <OrbivaPageHeaderSubtitle
      text={
        objectMetadataItem.nameSingular === 'opportunity' &&
        recordIndexViewType === ViewType.KANBAN
          ? 'Arraste o cartão para mudar de etapa'
          : null
      }
    />
  );
};
