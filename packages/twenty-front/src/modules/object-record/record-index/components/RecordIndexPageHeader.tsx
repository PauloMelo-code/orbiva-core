import { RecordIndexCommandMenu } from '@/command-menu-item/components/RecordIndexCommandMenu';
import { contextStoreCurrentViewIdComponentState } from '@/context-store/states/contextStoreCurrentViewIdComponentState';
import { contextStoreNumberOfSelectedRecordsComponentState } from '@/context-store/states/contextStoreNumberOfSelectedRecordsComponentState';
import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { useFilteredObjectMetadataItems } from '@/object-metadata/hooks/useFilteredObjectMetadataItems';
import { RecordIndexPageHeaderTitle } from '@/object-record/record-index/components/RecordIndexPageHeaderTitle';
import { RecordIndexPageHeaderIcon } from '@/object-record/record-index/components/RecordIndexPageHeaderIcon';
import { useOrbivaNamedViewTitle } from '@/orbiva/navigation/hooks/useOrbivaNamedViewTitle';
import { OrbivaPageHeader } from '@/orbiva/page-header/components/OrbivaPageHeader';
import { OrbivaRecordIndexHeaderSubtitle } from '@/orbiva/page-header/components/OrbivaRecordIndexHeaderSubtitle';
import { OrbivaRecordIndexNewLeadButton } from '@/orbiva/page-header/components/OrbivaNewLeadButton';
import { OrbivaUserMenu } from '@/orbiva/page-header/components/OrbivaUserMenu';
import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { SidePanelPageTitleSyncEffect } from '@/side-panel/components/SidePanelPageTitleSyncEffect';
import { SidePanelToggleButton } from '@/side-panel/components/SidePanelToggleButton';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { isDefined } from 'twenty-shared/utils';

export const RecordIndexPageHeader = () => {
  const workspaceSurface = useWorkspaceSurface();

  const { findObjectMetadataItemByNamePlural } =
    useFilteredObjectMetadataItems();

  const contextStoreNumberOfSelectedRecords = useAtomComponentStateValue(
    contextStoreNumberOfSelectedRecordsComponentState,
  );

  const { objectNamePlural } = useRecordIndexContextOrThrow();

  const objectMetadataItem =
    findObjectMetadataItemByNamePlural(objectNamePlural);

  const label = objectMetadataItem?.labelPlural ?? objectNamePlural;

  const contextStoreCurrentViewId = useAtomComponentStateValue(
    contextStoreCurrentViewIdComponentState,
  );
  const isLayoutCustomizationModeEnabled = useAtomStateValue(
    isLayoutCustomizationModeEnabledState,
  );
  const orbivaViewTitle = useOrbivaNamedViewTitle(contextStoreCurrentViewId);

  return (
    <OrbivaPageHeader>
      <SidePanelPageTitleSyncEffect pageTitle={label} />
      <PageCardHeader
        icon={
          <RecordIndexPageHeaderIcon objectMetadataItem={objectMetadataItem} />
        }
        title={
          <RecordIndexPageHeaderTitle
            label={orbivaViewTitle ?? label}
            numberOfSelectedRecords={contextStoreNumberOfSelectedRecords}
          />
        }
        tag={<OrbivaRecordIndexHeaderSubtitle />}
        actionButton={
          isDefined(contextStoreCurrentViewId) ? (
            <>
              <OrbivaRecordIndexNewLeadButton />
              <RecordIndexCommandMenu />
              {!isLayoutCustomizationModeEnabled &&
                workspaceSurface.type === 'main' && <SidePanelToggleButton />}
              {workspaceSurface.type === 'main' && <OrbivaUserMenu />}
            </>
          ) : undefined
        }
      />
    </OrbivaPageHeader>
  );
};
