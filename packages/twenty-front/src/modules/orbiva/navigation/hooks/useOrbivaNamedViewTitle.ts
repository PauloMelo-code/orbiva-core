import { isDefined } from 'twenty-shared/utils';

import { navigationMenuItemsSelector } from '@/navigation-menu-item/common/states/navigationMenuItemsSelector';
import { getOrbivaNamedViewNavigationItem } from '@/orbiva/navigation/utils/getOrbivaNamedViewNavigationItem';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

// Page title of an object index showing a view that a named sidebar item opens ("Agenda"
// instead of "Tarefas"); null otherwise.
export const useOrbivaNamedViewTitle = (
  viewId: string | null | undefined,
): string | null => {
  const navigationMenuItems = useAtomStateValue(navigationMenuItemsSelector);

  if (!isDefined(viewId)) {
    return null;
  }

  const item = navigationMenuItems.find(
    (navigationMenuItem) =>
      navigationMenuItem.viewId === viewId &&
      getOrbivaNamedViewNavigationItem(navigationMenuItem) !== null,
  );

  return getOrbivaNamedViewNavigationItem(item)?.name ?? null;
};
