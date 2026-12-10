import { createEmptyFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/constant/create-empty-flat-entity-maps.constant';
import { type FlatNavigationMenuItemMaps } from 'src/engine/metadata-modules/flat-navigation-menu-item/types/flat-navigation-menu-item-maps.type';
import { type FlatNavigationMenuItem } from 'src/engine/metadata-modules/flat-navigation-menu-item/types/flat-navigation-menu-item.type';
import { addFlatNavigationMenuItemToMapsAndUpdateIndex } from 'src/engine/metadata-modules/flat-navigation-menu-item/utils/add-flat-navigation-menu-item-to-maps-and-update-index.util';
import { computeOrbivaHiddenNavigationItemOperations } from 'src/engine/core-modules/orbiva/navigation/orbiva-navigation-board-items.util';
import { applyOrbivaNavigationLayoutToMaps } from 'src/engine/core-modules/orbiva/navigation/orbiva-navigation-layout.util';
import { STANDARD_NAVIGATION_MENU_ITEMS } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-navigation-menu-item.constant';

const STANDARD_APP_ID = 'standard-app';
const NOW = '2026-12-10T00:00:00.000Z';

const buildItem = (
  key: keyof typeof STANDARD_NAVIGATION_MENU_ITEMS,
  extra: Partial<FlatNavigationMenuItem> = {},
): FlatNavigationMenuItem =>
  ({
    id: key,
    universalIdentifier:
      STANDARD_NAVIGATION_MENU_ITEMS[key].universalIdentifier,
    type: STANDARD_NAVIGATION_MENU_ITEMS[key].type,
    userWorkspaceId: null,
    parentId: key === 'workspaceSection' ? null : 'workspaceSection',
    parentUniversalIdentifier:
      key === 'workspaceSection'
        ? null
        : STANDARD_NAVIGATION_MENU_ITEMS.workspaceSection.universalIdentifier,
    position: STANDARD_NAVIGATION_MENU_ITEMS[key].position,
    applicationId: STANDARD_APP_ID,
    isActive: true,
    overrides: null,
    ...extra,
  }) as FlatNavigationMenuItem;

const KEYS = [
  'workspaceSection',
  'allCompanies',
  'allPeople',
  'allOpportunities',
  'allTasks',
  'allNotes',
  'allDashboards',
  'workflowsFolder',
  'campaignsFolder',
] as const;

const compute = (navigationMenuItems: FlatNavigationMenuItem[]) =>
  computeOrbivaHiddenNavigationItemOperations({
    navigationMenuItems,
    twentyStandardApplicationId: STANDARD_APP_ID,
    now: NOW,
  });

describe('computeOrbivaHiddenNavigationItemOperations', () => {
  it('switches off Empresas, Notas and Painéis only', () => {
    const updates = compute(KEYS.map((key) => buildItem(key)));

    expect(updates.map((item) => item.id).sort()).toEqual([
      'allCompanies',
      'allDashboards',
      'allNotes',
    ]);
    expect(updates.every((item) => item.isActive === false)).toBe(true);
  });

  it('is idempotent and respects workspace choices and other applications', () => {
    const items = [
      buildItem('allCompanies', { isActive: false }),
      buildItem('allNotes', { overrides: { isActive: true } }),
      buildItem('allDashboards', { applicationId: 'custom-app' }),
    ];

    expect(compute(items)).toEqual([]);
  });
});

describe('applyOrbivaNavigationLayoutToMaps', () => {
  it('builds new workspaces with the three items switched off', () => {
    const flatNavigationMenuItemMaps: FlatNavigationMenuItemMaps = {
      ...createEmptyFlatEntityMaps(),
      byUserWorkspaceIdAndParentId: {},
    };

    for (const key of KEYS) {
      addFlatNavigationMenuItemToMapsAndUpdateIndex({
        flatNavigationMenuItem: buildItem(key),
        flatNavigationMenuItemMaps,
      });
    }

    const result = applyOrbivaNavigationLayoutToMaps({
      flatNavigationMenuItemMaps,
      workspaceId: 'workspace',
      twentyStandardApplicationId: STANDARD_APP_ID,
      now: NOW,
    });

    const isActiveOf = (key: (typeof KEYS)[number]) =>
      result.byUniversalIdentifier[
        STANDARD_NAVIGATION_MENU_ITEMS[key].universalIdentifier
      ]?.isActive;

    expect(isActiveOf('allCompanies')).toBe(false);
    expect(isActiveOf('allNotes')).toBe(false);
    expect(isActiveOf('allDashboards')).toBe(false);
    expect(isActiveOf('allPeople')).toBe(true);
    expect(isActiveOf('allOpportunities')).toBe(true);
  });
});
