import { gql } from '@apollo/client';
import { useQuery } from '@apollo/client/react';

// The roles of each member, which every signed-in member can already read (currentUser >
// workspaceMembers > roles); the shared member list the app keeps does not carry them.
// no-cache: the same field is loaded elsewhere with another selection.
const ORBIVA_WORKSPACE_MEMBER_ROLES = gql`
  query OrbivaWorkspaceMemberRoles {
    currentUser {
      id
      workspaceMembers {
        id
        roles {
          id
          universalIdentifier
        }
      }
    }
  }
`;

type OrbivaWorkspaceMemberRolesResult = {
  currentUser?: {
    workspaceMembers?:
      | { id: string; roles?: { universalIdentifier: string }[] | null }[]
      | null;
  } | null;
};

// null until known, or when the query fails (nobody is left out then).
export const useOrbivaMemberRoleIds = (): Record<string, string[]> | null => {
  const { data, error } = useQuery<OrbivaWorkspaceMemberRolesResult>(
    ORBIVA_WORKSPACE_MEMBER_ROLES,
    { fetchPolicy: 'no-cache' },
  );
  const workspaceMembers = data?.currentUser?.workspaceMembers;

  if (error !== undefined || !Array.isArray(workspaceMembers)) {
    return null;
  }

  return Object.fromEntries(
    workspaceMembers.map((member) => [
      member.id,
      (member.roles ?? []).map((role) => role.universalIdentifier),
    ]),
  );
};
