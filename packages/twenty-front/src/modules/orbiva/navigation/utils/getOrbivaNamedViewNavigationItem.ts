import { isNonEmptyString } from '@sniptt/guards';
import { NavigationMenuItemType } from 'twenty-shared/types';

// A view navigation item that carries its own name (apps define them so, e.g. orbiva-base
// "Agenda", a calendar view of tasks) reads as that name alone, with its own icon, instead of
// "<view name> · <object>". Items without a name keep Twenty's label.
export const getOrbivaNamedViewNavigationItem = (
  item:
    | { type?: string | null; name?: string | null; icon?: string | null }
    | null
    | undefined,
): { name: string; icon: string | null } | null => {
  const name = item?.name?.trim();

  return item?.type === NavigationMenuItemType.VIEW && isNonEmptyString(name)
    ? { name, icon: isNonEmptyString(item.icon) ? item.icon : null }
    : null;
};
