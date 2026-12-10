import { msg } from '@lingui/core/macro';
import { isDefined } from 'twenty-shared/utils';
import { v4 } from 'uuid';

import { computeOrbivaHiddenNavigationItemOperations } from 'src/engine/core-modules/orbiva/navigation/orbiva-navigation-board-items.util';
import { createEmptyFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/constant/create-empty-flat-entity-maps.constant';
import { type FlatNavigationMenuItemMaps } from 'src/engine/metadata-modules/flat-navigation-menu-item/types/flat-navigation-menu-item-maps.type';
import { type FlatNavigationMenuItem } from 'src/engine/metadata-modules/flat-navigation-menu-item/types/flat-navigation-menu-item.type';
import { addFlatNavigationMenuItemToMapsAndUpdateIndex } from 'src/engine/metadata-modules/flat-navigation-menu-item/utils/add-flat-navigation-menu-item-to-maps-and-update-index.util';
import { STANDARD_NAVIGATION_MENU_ITEMS } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-navigation-menu-item.constant';
import { i18nLabel } from 'src/engine/workspace-manager/twenty-standard-application/utils/i18n-label.util';
import { createStandardNavigationMenuItemSectionFlatMetadata } from 'src/engine/workspace-manager/twenty-standard-application/utils/navigation-menu-item/create-standard-navigation-menu-item-section-flat-metadata.util';

// Orbiva sidebar: the standard "Workspace" section shows as "Dia a dia" and the two new
// standard sections as "Crescer" and "Configurações" (pt-BR catalog). Apps attach their own
// items to these sections through parentUniversalIdentifier, so the identifiers are
// permanent. Position 1 is left for a niche pack section (niche-otica uses it).
export const ORBIVA_NAVIGATION_SECTIONS = {
  growSection: {
    universalIdentifier: '88d8f364-9eef-4e47-b4e1-63c3886607b6',
    name: i18nLabel(
      msg({ message: `Grow`, context: 'navigationMenuItem.name' }),
    ),
    position: 2,
  },
  settingsSection: {
    universalIdentifier: '09a8fc75-8869-48c2-9899-2f62e8fc72ad',
    name: i18nLabel(
      msg({ message: `Settings`, context: 'navigationMenuItem.name' }),
    ),
    position: 3,
  },
} as const;

type OrbivaSectionKey =
  | keyof typeof ORBIVA_NAVIGATION_SECTIONS
  | 'workspaceSection';

// Standard items that leave their upstream place. Relatórios (orbiva-base) takes
// position 2 of Crescer.
const ORBIVA_NAVIGATION_MOVES: {
  itemKey: keyof typeof STANDARD_NAVIGATION_MENU_ITEMS;
  sectionKey: OrbivaSectionKey;
  position: number;
}[] = [
  { itemKey: 'allOpportunities', sectionKey: 'workspaceSection', position: 0 },
  { itemKey: 'allCompanies', sectionKey: 'workspaceSection', position: 2 },
  { itemKey: 'workflowsFolder', sectionKey: 'growSection', position: 0 },
  { itemKey: 'campaignsFolder', sectionKey: 'growSection', position: 1 },
  { itemKey: 'allDashboards', sectionKey: 'growSection', position: 3 },
];

type OrbivaNavigationLayoutContext = {
  workspaceId: string;
  twentyStandardApplicationId: string;
  now: string;
};

// Creates the Orbiva sections and moves the standard items that are still where upstream put
// them (same parent and position). Items a workspace already moved are left alone. Runs once:
// nothing to do when the Crescer section exists or the standard Workspace section does not.
export const computeOrbivaNavigationLayoutOperations = ({
  navigationMenuItems,
  workspaceId,
  twentyStandardApplicationId,
  now,
}: OrbivaNavigationLayoutContext & {
  navigationMenuItems: FlatNavigationMenuItem[];
}): {
  flatEntityToCreate: FlatNavigationMenuItem[];
  flatEntityToUpdate: FlatNavigationMenuItem[];
} => {
  const itemByUniversalIdentifier = new Map(
    navigationMenuItems.map((item) => [item.universalIdentifier, item]),
  );
  const workspaceSection = itemByUniversalIdentifier.get(
    STANDARD_NAVIGATION_MENU_ITEMS.workspaceSection.universalIdentifier,
  );

  if (
    !isDefined(workspaceSection) ||
    itemByUniversalIdentifier.has(
      ORBIVA_NAVIGATION_SECTIONS.growSection.universalIdentifier,
    )
  ) {
    return { flatEntityToCreate: [], flatEntityToUpdate: [] };
  }

  const createSection = (key: keyof typeof ORBIVA_NAVIGATION_SECTIONS) =>
    createStandardNavigationMenuItemSectionFlatMetadata({
      ...ORBIVA_NAVIGATION_SECTIONS[key],
      navigationMenuItemId: v4(),
      workspaceId,
      twentyStandardApplicationId,
      now,
    });

  const sectionByKey: Record<OrbivaSectionKey, FlatNavigationMenuItem> = {
    workspaceSection,
    growSection: createSection('growSection'),
    settingsSection: createSection('settingsSection'),
  };

  const flatEntityToUpdate = ORBIVA_NAVIGATION_MOVES.flatMap(
    ({ itemKey, sectionKey, position }) => {
      const item = itemByUniversalIdentifier.get(
        STANDARD_NAVIGATION_MENU_ITEMS[itemKey].universalIdentifier,
      );
      const isWhereUpstreamPutIt =
        isDefined(item) &&
        item.applicationId === twentyStandardApplicationId &&
        item.parentUniversalIdentifier ===
          workspaceSection.universalIdentifier &&
        item.position === STANDARD_NAVIGATION_MENU_ITEMS[itemKey].position;

      if (!isWhereUpstreamPutIt) {
        return [];
      }

      const section = sectionByKey[sectionKey];

      return [
        {
          ...item,
          parentId: section.id,
          parentUniversalIdentifier: section.universalIdentifier,
          position,
          updatedAt: now,
        },
      ];
    },
  );

  return {
    flatEntityToCreate: [
      sectionByKey.growSection,
      sectionByKey.settingsSection,
    ],
    flatEntityToUpdate,
  };
};

// Same layout for a workspace being created: rebuilds the standard maps with it applied.
export const applyOrbivaNavigationLayoutToMaps = ({
  flatNavigationMenuItemMaps,
  ...context
}: OrbivaNavigationLayoutContext & {
  flatNavigationMenuItemMaps: FlatNavigationMenuItemMaps;
}): FlatNavigationMenuItemMaps => {
  const navigationMenuItems = Object.values(
    flatNavigationMenuItemMaps.byUniversalIdentifier,
  ).filter(isDefined);
  const { flatEntityToCreate, flatEntityToUpdate } =
    computeOrbivaNavigationLayoutOperations({
      navigationMenuItems,
      ...context,
    });
  const updatedItemByUniversalIdentifier = new Map(
    flatEntityToUpdate.map((item) => [item.universalIdentifier, item]),
  );
  const result: FlatNavigationMenuItemMaps = {
    ...createEmptyFlatEntityMaps(),
    byUserWorkspaceIdAndParentId: {},
  };

  const laidOutItems = [
    ...flatEntityToCreate,
    ...navigationMenuItems.map(
      (item) =>
        updatedItemByUniversalIdentifier.get(item.universalIdentifier) ?? item,
    ),
  ];
  // Items the board does not have start switched off (orbiva-navigation-board-items).
  const hiddenItemByUniversalIdentifier = new Map(
    computeOrbivaHiddenNavigationItemOperations({
      navigationMenuItems: laidOutItems,
      twentyStandardApplicationId: context.twentyStandardApplicationId,
      now: context.now,
    }).map((item) => [item.universalIdentifier, item]),
  );

  for (const item of laidOutItems) {
    addFlatNavigationMenuItemToMapsAndUpdateIndex({
      flatNavigationMenuItem:
        hiddenItemByUniversalIdentifier.get(item.universalIdentifier) ?? item,
      flatNavigationMenuItemMaps: result,
    });
  }

  return result;
};
