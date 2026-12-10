import { useObjectPermissionsForObject } from '@/object-record/hooks/useObjectPermissionsForObject';
import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { canCreateRecordsForObjectMetadataItem } from '@/object-record/utils/canCreateRecordsForObjectMetadataItem';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';

// The Leads page header (opportunities, main page, user allowed to create) gets the board's
// "Novo lead" instead of Twenty's "Criar".
export const useIsOrbivaNewLeadOnIndex = () => {
  const { objectMetadataItem } = useRecordIndexContextOrThrow();
  const workspaceSurface = useWorkspaceSurface();
  const objectPermissions = useObjectPermissionsForObject(
    objectMetadataItem.id,
  );

  return (
    objectMetadataItem.nameSingular === 'opportunity' &&
    workspaceSurface.type === 'main' &&
    canCreateRecordsForObjectMetadataItem({
      objectPermissions,
      objectMetadataItem,
    })
  );
};
