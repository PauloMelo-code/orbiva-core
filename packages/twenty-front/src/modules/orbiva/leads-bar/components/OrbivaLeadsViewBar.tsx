import { styled } from '@linaria/react';
import { type ReactNode } from 'react';
import { MOBILE_VIEWPORT } from 'twenty-ui/theme';

import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { recordIndexViewTypeState } from '@/object-record/record-index/states/recordIndexViewTypeState';
import {
  OrbivaLeadsFunnelSelect,
  OrbivaLeadsOwnerSelect,
  OrbivaLeadsSearch,
} from '@/orbiva/leads-bar/components/OrbivaLeadsFilterControls';
import { OrbivaLeadsSummary } from '@/orbiva/leads-bar/components/OrbivaLeadsSummary';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { ViewType } from '@/views/types/ViewType';

// Board filter row (Leads.dc.html): 20px from the header, 24px in, 10px between controls,
// wrapping on narrow screens; Twenty's "Opções" (layout, fields, import/export) at the end.
const StyledBar = styled.div`
  align-items: center;
  background: var(--orbiva-page);
  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  padding: 20px 24px 8px;
  width: 100%;

  @media (max-width: ${MOBILE_VIEWPORT}px) {
    gap: 8px;
    padding: 12px 16px 4px;

    & [data-orbiva-leads-summary] {
      margin-left: 0;
      white-space: normal;
    }
  }
`;

type OrbivaLeadsViewBarProps = {
  isReadOnly: boolean;
  optionsDropdownButton: ReactNode;
  // Twenty's view bar, given the options button it should show.
  children: (optionsDropdownButton: ReactNode) => ReactNode;
};

// On the Leads board the board's filter row replaces Twenty's view bar. That bar stays mounted
// but hidden: its effects keep loading the view's filters, sorts and search into the record
// index state that the row's controls change (same state the "Filtro" dropdown writes). Its
// options button moves to the row, so only one copy of that dropdown exists. Other objects,
// other view types and read-only views keep Twenty's bar.
export const OrbivaLeadsViewBar = ({
  isReadOnly,
  optionsDropdownButton,
  children,
}: OrbivaLeadsViewBarProps) => {
  const { objectMetadataItem } = useRecordIndexContextOrThrow();
  const recordIndexViewType = useAtomComponentStateValue(
    recordIndexViewTypeState,
  );

  const isLeadsBoard =
    !isReadOnly &&
    objectMetadataItem.nameSingular === 'opportunity' &&
    recordIndexViewType === ViewType.KANBAN;

  if (!isLeadsBoard) {
    return <>{children(optionsDropdownButton)}</>;
  }

  return (
    <>
      <StyledBar data-orbiva-leads-bar>
        <OrbivaLeadsFunnelSelect />
        <OrbivaLeadsOwnerSelect />
        <OrbivaLeadsSearch />
        <OrbivaLeadsSummary />
        {optionsDropdownButton}
      </StyledBar>
      <div hidden>{children(null)}</div>
    </>
  );
};
