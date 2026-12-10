import { type FlatNavigationMenuItem } from 'src/engine/metadata-modules/flat-navigation-menu-item/types/flat-navigation-menu-item.type';
import { STANDARD_NAVIGATION_MENU_ITEMS } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-navigation-menu-item.constant';

// Standard sidebar items the approved board does not have (owner decision, 10/12/2026):
// Empresas, Notas and Painéis. Only the navigation item is switched off (isActive false, the
// same state the sidebar editor's "hide" writes); the objects, views and records stay, and the
// items can be shown again from the sidebar editor.
export const ORBIVA_NAVIGATION_HIDDEN_STANDARD_ITEMS: (keyof typeof STANDARD_NAVIGATION_MENU_ITEMS)[] =
  ['allCompanies', 'allNotes', 'allDashboards'];

const HIDDEN_UNIVERSAL_IDENTIFIERS = new Set<string>(
  ORBIVA_NAVIGATION_HIDDEN_STANDARD_ITEMS.map(
    (key) => STANDARD_NAVIGATION_MENU_ITEMS[key].universalIdentifier,
  ),
);

// Updates that switch those items off. An item is left alone when it is not the standard
// application's, is already off, or carries a workspace override of isActive (the workspace
// chose). Idempotent: a second run finds nothing to do.
export const computeOrbivaHiddenNavigationItemOperations = ({
  navigationMenuItems,
  twentyStandardApplicationId,
  now,
}: {
  navigationMenuItems: FlatNavigationMenuItem[];
  twentyStandardApplicationId: string;
  now: string;
}): FlatNavigationMenuItem[] =>
  navigationMenuItems
    .filter(
      (item) =>
        HIDDEN_UNIVERSAL_IDENTIFIERS.has(item.universalIdentifier) &&
        item.applicationId === twentyStandardApplicationId &&
        item.isActive !== false &&
        (item.overrides as { isActive?: boolean } | null | undefined)
          ?.isActive === undefined,
    )
    .map((item) => ({ ...item, isActive: false, updatedAt: now }));
