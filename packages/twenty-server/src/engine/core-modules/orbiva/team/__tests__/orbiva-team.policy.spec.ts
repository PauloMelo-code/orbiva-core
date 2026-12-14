import { MEMBER_ROLE_UNIVERSAL_IDENTIFIER } from 'twenty-shared/constants';

import {
  buildOrbivaTeamView,
  decideOrbivaRoleChange,
  keepsAnOwner,
  ORBIVA_CLIENT_ROLE_UNIVERSAL_IDENTIFIERS,
  ORBIVA_OWNER_ROLE_UNIVERSAL_IDENTIFIER,
  ORBIVA_TEAM_MESSAGES,
  type OrbivaTeamMemberState,
} from 'src/engine/core-modules/orbiva/team/orbiva-team.policy';
import { STANDARD_ROLE } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-role.constant';

const [OWNER, MANAGER, SALESPERSON, ATTENDANT] =
  ORBIVA_CLIENT_ROLE_UNIVERSAL_IDENTIFIERS;
const ADMIN = STANDARD_ROLE.admin.universalIdentifier;
const LABELS: Record<string, string> = {
  [OWNER]: 'Dono',
  [MANAGER]: 'Gestor',
  [SALESPERSON]: 'Vendedor',
  [ATTENDANT]: 'Atendente',
  [ADMIN]: 'Admin',
  [MEMBER_ROLE_UNIVERSAL_IDENTIFIER]: 'Member',
};

const member = (
  id: string,
  name: string,
  roleUniversalIdentifier: string | null,
): OrbivaTeamMemberState => ({
  workspaceMemberId: id,
  userWorkspaceId: `uw-${id}`,
  name,
  email: `${id}@example.com`,
  roleUniversalIdentifier,
  roleLabel:
    roleUniversalIdentifier === null ? null : LABELS[roleUniversalIdentifier],
});

const ELIS = member('elis', 'Elis', OWNER);
const BRUNO = member('bruno', 'Bruno', MANAGER);
const CARLA = member('carla', 'Carla', SALESPERSON);
const DANI = member('dani', 'Dani', MEMBER_ROLE_UNIVERSAL_IDENTIFIER);
const SUPPORT = member('support', 'Suporte', ADMIN);
const CUSTOM = member('custom', 'Zé', '9b1d0c3e-4444-4f5a-8b6c-000000000004');
const TEAM = [ELIS, BRUNO, CARLA, DANI, SUPPORT, CUSTOM];

const decide = (
  caller: string | null,
  target: string,
  role: string,
  members = TEAM,
) =>
  decideOrbivaRoleChange({
    members,
    callerWorkspaceMemberId: caller,
    targetWorkspaceMemberId: target,
    roleUniversalIdentifier: role,
  });

const refusalOf = (decision: ReturnType<typeof decide>) =>
  decision.kind === 'refuse' ? decision.refusal : null;

describe('orbiva team policy', () => {
  it('the owner role is the first client role', () => {
    expect(OWNER).toBe(ORBIVA_OWNER_ROLE_UNIVERSAL_IDENTIFIER);
    expect(ORBIVA_CLIENT_ROLE_UNIVERSAL_IDENTIFIERS).toHaveLength(4);
  });

  describe('list', () => {
    it('hides the agency support and shows only id, name, e-mail, role label and canChange', () => {
      const view = buildOrbivaTeamView(TEAM, 'elis');

      expect(view.canManage).toBe(true);
      expect(view.members.map((row) => row.id)).toEqual([
        'bruno',
        'carla',
        'dani',
        'elis',
        'custom',
      ]);
      expect(Object.keys(view.members[0]).sort()).toEqual([
        'canChange',
        'email',
        'id',
        'name',
        'roleLabel',
      ]);
    });

    it('the Dono may change client roles and Member, never themselves nor other roles', () => {
      const canChange = Object.fromEntries(
        buildOrbivaTeamView(TEAM, 'elis').members.map((row) => [
          row.id,
          row.canChange,
        ]),
      );

      expect(canChange).toEqual({
        bruno: true,
        carla: true,
        dani: true,
        elis: false,
        custom: false,
      });
    });

    it.each(['bruno', 'carla', null])(
      'caller %s reads the list without changing anything',
      (caller) => {
        const view = buildOrbivaTeamView(TEAM, caller);

        expect(view.canManage).toBe(false);
        expect(view.members.every((row) => !row.canChange)).toBe(true);
      },
    );

    it('a member without a role reads "Sem papel" and cannot be changed', () => {
      const view = buildOrbivaTeamView([ELIS, member('x', 'X', null)], 'elis');

      expect(view.members.find((row) => row.id === 'x')).toMatchObject({
        roleLabel: 'Sem papel',
        canChange: false,
      });
    });
  });

  describe('set role', () => {
    it('Dono changes Vendedor to Atendente', () => {
      expect(decide('elis', 'carla', ATTENDANT)).toEqual({
        kind: 'change',
        caller: ELIS,
        target: CARLA,
      });
    });

    it('Dono gives a client role to a Member', () => {
      expect(decide('elis', 'dani', SALESPERSON)).toMatchObject({
        kind: 'change',
        target: DANI,
      });
    });

    it('Dono can make someone else Dono', () => {
      expect(decide('elis', 'bruno', OWNER).kind).toBe('change');
    });

    it('the same role changes nothing', () => {
      expect(decide('elis', 'carla', SALESPERSON)).toEqual({
        kind: 'unchanged',
        target: CARLA,
      });
    });

    it.each([ADMIN, MEMBER_ROLE_UNIVERSAL_IDENTIFIER, 'not-a-role'])(
      'refuses a target role outside the four client roles (%s)',
      (role) => {
        expect(refusalOf(decide('elis', 'carla', role))).toEqual({
          status: 400,
          message: ORBIVA_TEAM_MESSAGES.invalidRole,
        });
      },
    );

    it.each([
      ['Gestor', 'bruno'],
      ['Vendedor', 'carla'],
      ['Member', 'dani'],
      ['agency support', 'support'],
      ['unknown caller', 'nobody'],
    ])('refuses a caller who is not Dono (%s)', (_label, caller) => {
      expect(refusalOf(decide(caller, 'carla', ATTENDANT))).toEqual({
        status: 403,
        message: ORBIVA_TEAM_MESSAGES.notOwner,
      });
    });

    it('refuses a caller without a member (no user)', () => {
      expect(refusalOf(decide(null, 'carla', ATTENDANT))?.status).toBe(403);
    });

    it('refuses the agency support member with the same answer as an unknown one', () => {
      const support = refusalOf(decide('elis', 'support', SALESPERSON));
      const unknown = refusalOf(decide('elis', 'nobody', SALESPERSON));

      expect(support).toEqual({
        status: 403,
        message: ORBIVA_TEAM_MESSAGES.notChangeable,
      });
      expect(unknown).toEqual(support);
    });

    it('refuses a member holding a role that is neither a client role nor Member', () => {
      expect(refusalOf(decide('elis', 'custom', SALESPERSON))?.message).toBe(
        ORBIVA_TEAM_MESSAGES.notChangeable,
      );
    });

    it('refuses a member without any role', () => {
      const members = [ELIS, member('x', 'X', null)];

      expect(refusalOf(decide('elis', 'x', SALESPERSON, members))?.message).toBe(
        ORBIVA_TEAM_MESSAGES.notChangeable,
      );
    });

    it('refuses changing your own role', () => {
      expect(refusalOf(decide('elis', 'elis', MANAGER))).toEqual({
        status: 403,
        message: ORBIVA_TEAM_MESSAGES.self,
      });
    });

    it('demoting one of two Donos is fine', () => {
      const members = [ELIS, member('bia', 'Bia', OWNER), CARLA];

      expect(decide('elis', 'bia', MANAGER, members).kind).toBe('change');
    });
  });

  describe('last Dono', () => {
    it('keepsAnOwner is false when the only Dono loses the role', () => {
      expect(keepsAnOwner([ELIS, BRUNO], 'elis', MANAGER)).toBe(false);
      expect(keepsAnOwner([ELIS, BRUNO], 'elis', OWNER)).toBe(true);
      expect(keepsAnOwner([ELIS, BRUNO], 'bruno', ATTENDANT)).toBe(true);
    });

    // The only Dono can never be demoted through decide: the caller must be a Dono other than
    // the target, so one always remains (two Donos demoting each other at once are serialized
    // by the service, and the second one is then no longer a Dono).
    it('the only Dono cannot lose the role: as the caller it is a self-change', () => {
      expect(refusalOf(decide('elis', 'elis', MANAGER))?.message).toBe(
        ORBIVA_TEAM_MESSAGES.self,
      );
    });

    it('after one Dono demoted the other, the demoted one can no longer demote back', () => {
      const afterFirst = [ELIS, member('bia', 'Bia', MANAGER)];

      expect(refusalOf(decide('bia', 'elis', MANAGER, afterFirst))).toEqual({
        status: 403,
        message: ORBIVA_TEAM_MESSAGES.notOwner,
      });
    });
  });
});
