import { MEMBER_ROLE_UNIVERSAL_IDENTIFIER } from 'twenty-shared/constants';

import { STANDARD_ROLE } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-role.constant';

// The four client roles of the orbiva-base app. Must equal the identifiers in
// twenty-apps/orbiva-base/src/constants/universal-identifiers.ts (the app's
// team-roles test compares them with this file).
export const ORBIVA_OWNER_ROLE_UNIVERSAL_IDENTIFIER =
  'ad116bf8-9e61-4cc6-9a3b-6b92fdd6ec4f';
export const ORBIVA_CLIENT_ROLE_UNIVERSAL_IDENTIFIERS: readonly string[] = [
  ORBIVA_OWNER_ROLE_UNIVERSAL_IDENTIFIER, // Dono
  'fe7291b1-afeb-4993-8c21-d3a31755404c', // Gestor
  'a961fcdd-11b3-4908-a217-fea75fd62d0b', // Vendedor
  '38a973bc-3791-40df-9833-9aef5c9157ad', // Atendente
];

// Messages a client reads: the same shape whatever the reason, Portuguese, no ids.
export const ORBIVA_TEAM_MESSAGES = {
  invalidRequest: 'Pedido inválido.',
  invalidRole: 'Escolha um destes papéis: Dono, Gestor, Vendedor ou Atendente.',
  notOwner: 'Só o Dono da conta pode mudar o papel de alguém da equipe.',
  notChangeable: 'O papel desta pessoa não pode ser mudado aqui.',
  self: 'Você não pode mudar o seu próprio papel. Peça a outro Dono da conta.',
  lastOwner:
    'A conta precisa ter pelo menos um Dono. Passe outra pessoa para Dono antes.',
  unavailable:
    'A troca de papel ainda não está disponível nesta conta. Fale com a agência.',
  failed: 'Não foi possível concluir agora. Tente de novo em instantes.',
} as const;

export type OrbivaTeamMemberState = {
  workspaceMemberId: string;
  userWorkspaceId: string;
  name: string;
  email: string;
  roleUniversalIdentifier: string | null;
  roleLabel: string | null;
};

// All a caller ever gets about another member.
export type OrbivaTeamMemberView = {
  id: string;
  name: string;
  email: string;
  roleLabel: string;
  canChange: boolean;
};

export type OrbivaTeamView = {
  canManage: boolean;
  members: OrbivaTeamMemberView[];
};

export type OrbivaTeamRefusal = { status: number; message: string };

export type OrbivaRoleChangeDecision =
  | { kind: 'refuse'; refusal: OrbivaTeamRefusal }
  | { kind: 'unchanged'; target: OrbivaTeamMemberState }
  | {
      kind: 'change';
      caller: OrbivaTeamMemberState;
      target: OrbivaTeamMemberState;
    };

const isClientRole = (roleUniversalIdentifier: string | null): boolean =>
  roleUniversalIdentifier !== null &&
  ORBIVA_CLIENT_ROLE_UNIVERSAL_IDENTIFIERS.includes(roleUniversalIdentifier);

// The agency support access holds the standard Admin role: never listed, never changed.
const isAgencySupport = (member: OrbivaTeamMemberState): boolean =>
  member.roleUniversalIdentifier === STANDARD_ROLE.admin.universalIdentifier;

const isOwner = (member: OrbivaTeamMemberState | undefined): boolean =>
  member?.roleUniversalIdentifier === ORBIVA_OWNER_ROLE_UNIVERSAL_IDENTIFIER;

// A client role, or Twenty's "Member" (people who joined before the default role was set).
const holdsChangeableRole = (member: OrbivaTeamMemberState): boolean =>
  isClientRole(member.roleUniversalIdentifier) ||
  member.roleUniversalIdentifier === MEMBER_ROLE_UNIVERSAL_IDENTIFIER;

const refuse = (
  status: number,
  message: string,
): OrbivaRoleChangeDecision => ({ kind: 'refuse', refusal: { status, message } });

export const buildOrbivaTeamView = (
  members: OrbivaTeamMemberState[],
  callerWorkspaceMemberId: string | null,
): OrbivaTeamView => {
  const canManage = isOwner(
    members.find(
      (member) => member.workspaceMemberId === callerWorkspaceMemberId,
    ),
  );

  return {
    canManage,
    members: members
      .filter((member) => !isAgencySupport(member))
      .map((member) => ({
        id: member.workspaceMemberId,
        name: member.name,
        email: member.email,
        roleLabel: member.roleLabel ?? 'Sem papel',
        canChange:
          canManage &&
          member.workspaceMemberId !== callerWorkspaceMemberId &&
          holdsChangeableRole(member),
      }))
      .sort((memberA, memberB) =>
        memberA.name.localeCompare(memberB.name, 'pt-BR'),
      ),
  };
};

// True when the account still has a Dono once the target holds the new role.
export const keepsAnOwner = (
  members: OrbivaTeamMemberState[],
  targetWorkspaceMemberId: string,
  newRoleUniversalIdentifier: string,
): boolean =>
  newRoleUniversalIdentifier === ORBIVA_OWNER_ROLE_UNIVERSAL_IDENTIFIER ||
  members.some(
    (member) =>
      member.workspaceMemberId !== targetWorkspaceMemberId && isOwner(member),
  );

export const decideOrbivaRoleChange = ({
  members,
  callerWorkspaceMemberId,
  targetWorkspaceMemberId,
  roleUniversalIdentifier,
}: {
  members: OrbivaTeamMemberState[];
  callerWorkspaceMemberId: string | null;
  targetWorkspaceMemberId: string;
  roleUniversalIdentifier: string;
}): OrbivaRoleChangeDecision => {
  if (!isClientRole(roleUniversalIdentifier)) {
    return refuse(400, ORBIVA_TEAM_MESSAGES.invalidRole);
  }

  const caller = members.find(
    (member) => member.workspaceMemberId === callerWorkspaceMemberId,
  );

  if (caller === undefined || !isOwner(caller)) {
    return refuse(403, ORBIVA_TEAM_MESSAGES.notOwner);
  }

  const target = members.find(
    (member) => member.workspaceMemberId === targetWorkspaceMemberId,
  );

  // Unknown and agency support read the same, so the answer reveals nothing.
  if (
    target === undefined ||
    isAgencySupport(target) ||
    !holdsChangeableRole(target)
  ) {
    return refuse(403, ORBIVA_TEAM_MESSAGES.notChangeable);
  }

  if (target.workspaceMemberId === caller.workspaceMemberId) {
    return refuse(403, ORBIVA_TEAM_MESSAGES.self);
  }

  if (target.roleUniversalIdentifier === roleUniversalIdentifier) {
    return { kind: 'unchanged', target };
  }

  // Defensive: the caller is a Dono who cannot change themselves, so this only bites when the
  // state is stale (two Donos demoting each other at once; the service serializes them).
  if (!keepsAnOwner(members, target.workspaceMemberId, roleUniversalIdentifier)) {
    return refuse(409, ORBIVA_TEAM_MESSAGES.lastOwner);
  }

  return { kind: 'change', caller, target };
};
