import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { currentWorkspaceState } from '@/auth/states/currentWorkspaceState';
import {
  ORBIVA_CONVERSATIONS_NAVIGATION_ITEM_UNIVERSAL_IDENTIFIER,
  ORBIVA_HOME_NAVIGATION_ITEM_UNIVERSAL_IDENTIFIER,
} from '@/orbiva/sidebar/constants/OrbivaNavigationIdentifiers';
import { useOrbivaUnansweredCount } from '@/orbiva/sidebar/hooks/useOrbivaUnansweredCount';
import { getOrbivaHomeHeaderCopy } from '@/orbiva/page-header/utils/getOrbivaHomeHeaderCopy';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

type OrbivaStandalonePageHeader = {
  title: string | null;
  subtitle: string | null;
  hasNewLead: boolean;
};

// Header copy of the app pages the board draws: Início greets the user and shows the date and
// the account ("Novo lead" beside it), Conversas tells how many wait for an answer. Other
// pages keep their navigation item's name.
export const useOrbivaStandalonePageHeader = (
  navigationMenuItem: { universalIdentifier?: string | null } | undefined,
): OrbivaStandalonePageHeader => {
  const currentWorkspaceMember = useAtomStateValue(currentWorkspaceMemberState);
  const currentWorkspace = useAtomStateValue(currentWorkspaceState);
  const unansweredCount = useOrbivaUnansweredCount();

  const universalIdentifier = navigationMenuItem?.universalIdentifier;

  if (universalIdentifier === ORBIVA_HOME_NAVIGATION_ITEM_UNIVERSAL_IDENTIFIER) {
    const timeZone = currentWorkspaceMember?.timeZone;
    const { title, subtitle } = getOrbivaHomeHeaderCopy({
      firstName: currentWorkspaceMember?.name?.firstName,
      workspaceName: currentWorkspace?.displayName,
      now: new Date(),
      timeZone:
        typeof timeZone === 'string' && timeZone !== '' && timeZone !== 'system'
          ? timeZone
          : undefined,
    });

    return { title, subtitle, hasNewLead: true };
  }

  if (
    universalIdentifier ===
    ORBIVA_CONVERSATIONS_NAVIGATION_ITEM_UNIVERSAL_IDENTIFIER
  ) {
    return {
      title: null,
      subtitle:
        unansweredCount === null
          ? null
          : `${unansweredCount} aguardando resposta`,
      hasNewLead: false,
    };
  }

  return { title: null, subtitle: null, hasNewLead: false };
};
