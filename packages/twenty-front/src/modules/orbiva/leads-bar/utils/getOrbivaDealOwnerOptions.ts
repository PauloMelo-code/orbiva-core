// The "Responsável" choices of the Leads bar: the people of the account, by name (e-mail when
// the name is empty), without the agency support user. That user is the only one provisioned
// with the standard Admin role (orbiva-admin); the client roles are Dono, Gestor, Vendedor and
// Atendente. When every member is an Admin (the agency's own workspace) nobody is left out.
export const ORBIVA_STANDARD_ADMIN_ROLE_UNIVERSAL_IDENTIFIER =
  '20202020-02c2-43f2-b94d-cab1f2b532eb';

type OwnerMember = {
  id: string;
  name?: { firstName?: string | null; lastName?: string | null } | null;
  userEmail?: string | null;
};

export type OrbivaDealOwnerOption = { id: string; label: string };

export const getOrbivaDealOwnerOptions = (
  members: OwnerMember[],
  roleIdsByMemberId: Record<string, string[]> | null,
): OrbivaDealOwnerOption[] => {
  const isSupport = (member: OwnerMember) => {
    const roleIds = roleIdsByMemberId?.[member.id] ?? [];

    return (
      roleIds.length > 0 &&
      roleIds.every(
        (roleId) => roleId === ORBIVA_STANDARD_ADMIN_ROLE_UNIVERSAL_IDENTIFIER,
      )
    );
  };
  const clients = members.filter((member) => !isSupport(member));

  return (clients.length > 0 ? clients : members).map((member) => ({
    id: member.id,
    label:
      `${member.name?.firstName ?? ''} ${member.name?.lastName ?? ''}`.trim() ||
      member.userEmail ||
      member.id,
  }));
};
