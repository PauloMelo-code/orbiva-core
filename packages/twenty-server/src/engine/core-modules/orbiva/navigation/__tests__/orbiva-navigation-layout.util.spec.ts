import { NavigationMenuItemType } from 'twenty-shared/types';

import { createEmptyFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/constant/create-empty-flat-entity-maps.constant';
import { type FlatNavigationMenuItemMaps } from 'src/engine/metadata-modules/flat-navigation-menu-item/types/flat-navigation-menu-item-maps.type';
import { type FlatNavigationMenuItem } from 'src/engine/metadata-modules/flat-navigation-menu-item/types/flat-navigation-menu-item.type';
import { addFlatNavigationMenuItemToMapsAndUpdateIndex } from 'src/engine/metadata-modules/flat-navigation-menu-item/utils/add-flat-navigation-menu-item-to-maps-and-update-index.util';
import {
  applyOrbivaNavigationLayoutToMaps,
  computeOrbivaNavigationLayoutOperations,
  ORBIVA_NAVIGATION_SECTIONS,
} from 'src/engine/core-modules/orbiva/navigation/orbiva-navigation-layout.util';
import { STANDARD_NAVIGATION_MENU_ITEMS } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-navigation-menu-item.constant';

const STANDARD_APP_ID = 'standard-app';
const WORKSPACE_SECTION_UID =
  STANDARD_NAVIGATION_MENU_ITEMS.workspaceSection.universalIdentifier;

const buildItem = (
  key: keyof typeof STANDARD_NAVIGATION_MENU_ITEMS,
  overrides: Partial<FlatNavigationMenuItem> = {},
): FlatNavigationMenuItem =>
  ({
    id: key,
    universalIdentifier:
      STANDARD_NAVIGATION_MENU_ITEMS[key].universalIdentifier,
    type: STANDARD_NAVIGATION_MENU_ITEMS[key].type,
    userWorkspaceId: null,
    parentId: key === 'workspaceSection' ? null : 'workspaceSection',
    parentUniversalIdentifier:
      key === 'workspaceSection' ? null : WORKSPACE_SECTION_UID,
    position: STANDARD_NAVIGATION_MENU_ITEMS[key].position,
    applicationId: STANDARD_APP_ID,
    ...overrides,
  }) as FlatNavigationMenuItem;

// The standard sidebar as upstream builds it: everything in the Workspace section.
const buildUpstreamItems = () =>
  (
    [
      'workspaceSection',
      'allCompanies',
      'allPeople',
      'allOpportunities',
      'allTasks',
      'allNotes',
      'allDashboards',
      'workflowsFolder',
      'campaignsFolder',
    ] as const
  ).map((key) => buildItem(key));

const compute = (navigationMenuItems: FlatNavigationMenuItem[]) =>
  computeOrbivaNavigationLayoutOperations({
    navigationMenuItems,
    workspaceId: 'workspace',
    twentyStandardApplicationId: STANDARD_APP_ID,
    now: '2026-12-09T00:00:00.000Z',
  });

const placementOf = (items: FlatNavigationMenuItem[]) =>
  Object.fromEntries(
    items.map((item) => [
      item.id,
      [item.parentUniversalIdentifier, item.position],
    ]),
  );

describe('computeOrbivaNavigationLayoutOperations', () => {
  it('creates Crescer and Configurações and moves the untouched standard items', () => {
    const { flatEntityToCreate, flatEntityToUpdate } =
      compute(buildUpstreamItems());

    expect(flatEntityToCreate).toHaveLength(2);
    expect(flatEntityToCreate).toEqual(
      Object.values(ORBIVA_NAVIGATION_SECTIONS).map((section) =>
        expect.objectContaining({
          ...section,
          type: NavigationMenuItemType.SECTION,
          parentId: null,
          applicationId: STANDARD_APP_ID,
          workspaceId: 'workspace',
        }),
      ),
    );

    const growUid = ORBIVA_NAVIGATION_SECTIONS.growSection.universalIdentifier;

    expect(placementOf(flatEntityToUpdate)).toEqual({
      allOpportunities: [WORKSPACE_SECTION_UID, 0],
      allCompanies: [WORKSPACE_SECTION_UID, 2],
      workflowsFolder: [growUid, 0],
      campaignsFolder: [growUid, 1],
      allDashboards: [growUid, 3],
    });
    expect(
      flatEntityToUpdate.find((item) => item.id === 'workflowsFolder')
        ?.parentId,
    ).toBe(flatEntityToCreate[0].id);
  });

  it('leaves alone the items a workspace already moved', () => {
    const items = buildUpstreamItems().map((item) => {
      if (item.id === 'workflowsFolder') {
        return { ...item, position: 1 };
      }
      if (item.id === 'allDashboards') {
        return { ...item, parentId: null, parentUniversalIdentifier: null };
      }

      return item;
    });

    const { flatEntityToUpdate } = compute(items);

    expect(Object.keys(placementOf(flatEntityToUpdate)).sort()).toEqual([
      'allCompanies',
      'allOpportunities',
      'campaignsFolder',
    ]);
  });

  it('does nothing once applied or without the standard Workspace section', () => {
    const alreadyApplied = compute([
      ...buildUpstreamItems(),
      {
        ...buildItem('workspaceSection'),
        id: 'grow',
        universalIdentifier:
          ORBIVA_NAVIGATION_SECTIONS.growSection.universalIdentifier,
      },
    ]);
    const withoutSection = compute(
      buildUpstreamItems().filter((item) => item.id !== 'workspaceSection'),
    );

    for (const result of [alreadyApplied, withoutSection]) {
      expect(result).toEqual({
        flatEntityToCreate: [],
        flatEntityToUpdate: [],
      });
    }
  });
});

describe('applyOrbivaNavigationLayoutToMaps', () => {
  it('rebuilds the maps and the parent index with the layout applied', () => {
    const flatNavigationMenuItemMaps: FlatNavigationMenuItemMaps = {
      ...createEmptyFlatEntityMaps(),
      byUserWorkspaceIdAndParentId: {},
    };

    for (const flatNavigationMenuItem of buildUpstreamItems()) {
      addFlatNavigationMenuItemToMapsAndUpdateIndex({
        flatNavigationMenuItem,
        flatNavigationMenuItemMaps,
      });
    }

    const result = applyOrbivaNavigationLayoutToMaps({
      flatNavigationMenuItemMaps,
      workspaceId: 'workspace',
      twentyStandardApplicationId: STANDARD_APP_ID,
      now: '2026-12-09T00:00:00.000Z',
    });

    const growSection =
      result.byUniversalIdentifier[
        ORBIVA_NAVIGATION_SECTIONS.growSection.universalIdentifier
      ];

    expect(Object.keys(result.byUniversalIdentifier)).toHaveLength(11);
    expect(
      result.byUserWorkspaceIdAndParentId['null']?.[growSection?.id ?? '']?.map(
        (item) => item.id,
      ),
    ).toEqual(['allDashboards', 'workflowsFolder', 'campaignsFolder']);
    expect(
      result.byUserWorkspaceIdAndParentId['null']?.['workspaceSection']?.map(
        (item) => item.id,
      ),
    ).toEqual([
      'allCompanies',
      'allPeople',
      'allOpportunities',
      'allTasks',
      'allNotes',
    ]);
  });
});
