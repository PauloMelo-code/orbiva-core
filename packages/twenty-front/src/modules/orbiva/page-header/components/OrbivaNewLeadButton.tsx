import { styled } from '@linaria/react';
import { useToast } from 'twenty-ui/components/feedback';
import { IconPlus } from 'twenty-ui/icon';
import { MOBILE_VIEWPORT } from 'twenty-ui/theme';

import { getToastOptionsFromError } from '@/error-handler/utils/getToastOptionsFromError';
import { useObjectMetadataItem } from '@/object-metadata/hooks/useObjectMetadataItem';
import { useCreateNewRecord } from '@/object-record/hooks/useCreateNewRecord';
import { useObjectPermissionsForObject } from '@/object-record/hooks/useObjectPermissionsForObject';
import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { useCreateNewIndexRecord } from '@/object-record/record-table/hooks/useCreateNewIndexRecord';
import { canCreateRecordsForObjectMetadataItem } from '@/object-record/utils/canCreateRecordsForObjectMetadataItem';
import { useIsOrbivaNewLeadOnIndex } from '@/orbiva/page-header/hooks/useIsOrbivaNewLeadOnIndex';

// Board primary action (Main.dc.html, Leads.dc.html): 44px, accent fill, white 15/600
// (6.2:1 on the default violet), plus icon. On phones only the icon shows; the label stays
// as the accessible name.
const StyledButton = styled.button`
  align-items: center;
  background: var(--orbiva-primary);
  border: 0;
  border-radius: var(--orbiva-radius-control);
  color: var(--orbiva-on-primary);
  cursor: pointer;
  display: flex;
  flex: none;
  font-family: var(--orbiva-font-body);
  font-size: var(--orbiva-font-size-15);
  font-weight: 600;
  gap: 8px;
  height: 44px;
  padding: 0 16px;
  white-space: nowrap;

  &:hover {
    filter: brightness(0.94);
  }

  &:focus-visible {
    outline: 2px solid var(--orbiva-primary);
    outline-offset: 2px;
  }

  @media (max-width: ${MOBILE_VIEWPORT}px) {
    justify-content: center;
    padding: 0;
    width: 44px;

    & > span {
      clip-path: inset(50%);
      height: 1px;
      overflow: hidden;
      position: absolute;
      white-space: nowrap;
      width: 1px;
    }
  }
`;

const NewLeadButtonView = ({ onClick }: { onClick: () => void }) => (
  <StyledButton type="button" onClick={onClick} data-orbiva-new-lead>
    <IconPlus size={18} stroke={1.8} aria-hidden />
    <span>Novo lead</span>
  </StyledButton>
);

// Leads page: the same action as Twenty's "Criar" of the index (a card in the first column,
// opened for editing), which this button replaces there (useOrbivaHiddenIndexCommandKey).
export const OrbivaRecordIndexNewLeadButton = () => {
  const { objectMetadataItem, recordIndexId } = useRecordIndexContextOrThrow();
  const isShown = useIsOrbivaNewLeadOnIndex();
  const { enqueueToast } = useToast();
  const { createNewIndexRecord } = useCreateNewIndexRecord({
    objectMetadataItem,
    instanceId: recordIndexId,
  });

  if (!isShown) {
    return null;
  }

  return (
    <NewLeadButtonView
      onClick={() =>
        void createNewIndexRecord({ position: 'first' }).catch((error) =>
          enqueueToast(getToastOptionsFromError({ error })),
        )
      }
    />
  );
};

// Pages without a lead list (Início): Twenty's global "create record" for opportunities.
export const OrbivaGlobalNewLeadButton = () => {
  const { objectMetadataItem } = useObjectMetadataItem({
    objectNameSingular: 'opportunity',
  });
  const objectPermissions = useObjectPermissionsForObject(
    objectMetadataItem.id,
  );
  const { enqueueToast } = useToast();
  const { createNewRecord } = useCreateNewRecord({ objectMetadataItem });

  if (
    !canCreateRecordsForObjectMetadataItem({
      objectPermissions,
      objectMetadataItem,
    })
  ) {
    return null;
  }

  return (
    <NewLeadButtonView
      onClick={() =>
        void createNewRecord({ position: 'first' }).catch((error) =>
          enqueueToast(getToastOptionsFromError({ error })),
        )
      }
    />
  );
};
