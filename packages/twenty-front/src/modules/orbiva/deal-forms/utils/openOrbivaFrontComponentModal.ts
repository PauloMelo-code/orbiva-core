import type { Store } from 'jotai/vanilla/store';

import { headlessCommandContextApisState } from '@/command-menu-item/engine-command/states/headlessCommandContextApisState';
import { type HeadlessFrontComponentCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { commandMenuItemsSelector } from '@/command-menu-item/states/commandMenuItemsSelector';
import { MAIN_CONTEXT_STORE_INSTANCE_ID } from '@/context-store/constants/MainContextStoreInstanceId';
import { objectMetadataItemsSelector } from '@/object-metadata/states/objectMetadataItemsSelector';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { EngineComponentKey } from '~/generated-metadata/graphql';

// Mounts a front component for one record through the command runner, as a command menu
// click does. The runner shows a modal front component in OrbivaFrontComponentModal and the
// component's unmountFrontComponent() closes it.
export const openOrbivaFrontComponentModal = ({
  store,
  frontComponentId,
  objectNameSingular,
  recordId,
}: {
  store: Store;
  frontComponentId: string;
  objectNameSingular: string;
  recordId: string;
}) => {
  // Same key as the command that opens this component: its button stays disabled while open.
  const engineCommandId =
    store
      .get(commandMenuItemsSelector.atom)
      .find((item) => item.frontComponentId === frontComponentId)?.id ??
    frontComponentId;

  const objectMetadataItem =
    store
      .get(objectMetadataItemsSelector.atom)
      .find((item) => item.nameSingular === objectNameSingular) ?? null;

  const record = store.get(recordStoreFamilyState.atomFamily(recordId));

  const commandContextApi: HeadlessFrontComponentCommandContextApi = {
    engineComponentKey: EngineComponentKey.FRONT_COMPONENT_RENDERER,
    contextStoreInstanceId: MAIN_CONTEXT_STORE_INSTANCE_ID,
    objectMetadataItem,
    coreObjectName: null,
    currentViewId: null,
    recordIndexId: null,
    targetedRecordsRule: { mode: 'selection', selectedRecordIds: [recordId] },
    selectedRecords: [record ?? ({ id: recordId } as ObjectRecord)],
    graphqlFilter: { id: { in: [recordId] } },
    payload: null,
    navigationTargetObjectMetadataId: null,
    frontComponentId,
  };

  store.set(headlessCommandContextApisState.atom, (previousMap) =>
    previousMap.has(engineCommandId)
      ? previousMap
      : new Map(previousMap).set(engineCommandId, commandContextApi),
  );
};
