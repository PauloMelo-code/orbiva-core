import { Test } from '@nestjs/testing';

import { MEMBER_ROLE_UNIVERSAL_IDENTIFIER } from 'twenty-shared/constants';

import {
  ORBIVA_CLIENT_ROLE_UNIVERSAL_IDENTIFIERS,
  ORBIVA_TEAM_MESSAGES,
} from 'src/engine/core-modules/orbiva/team/orbiva-team.policy';
import { OrbivaTeamService } from 'src/engine/core-modules/orbiva/team/orbiva-team.service';
import { RoleAssignmentWriteService } from 'src/engine/permissions/role-assignment/role-assignment-write.service';
import { WorkspaceOrmManager } from 'src/engine/twenty-orm/workspace-orm.manager';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { STANDARD_ROLE } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-role.constant';

const WORKSPACE_ID = '7f1c2b4e-1111-4a3b-9c2d-000000000001';
const [OWNER, MANAGER, SALESPERSON, ATTENDANT] =
  ORBIVA_CLIENT_ROLE_UNIVERSAL_IDENTIFIERS;
const ROLES = [
  [OWNER, 'Dono'],
  [MANAGER, 'Gestor'],
  [SALESPERSON, 'Vendedor'],
  [ATTENDANT, 'Atendente'],
  [STANDARD_ROLE.admin.universalIdentifier, 'Admin'],
  [MEMBER_ROLE_UNIVERSAL_IDENTIFIER, 'Member'],
].map(([universalIdentifier, label]) => ({
  id: `role-${label}`,
  universalIdentifier,
  label,
}));

const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const ELIS = uuid(1);
const BRUNO = uuid(2);
const CARLA = uuid(3);
const SUPPORT = uuid(4);
const BIA = uuid(5);

type Fixture = { id: string; first: string; role: string };

const buildCache = (people: Fixture[], withAuditObject = true) => ({
  flatRoleMaps: {
    byUniversalIdentifier: Object.fromEntries(
      ROLES.map((role) => [role.universalIdentifier, role]),
    ),
  },
  flatRoleTargetMaps: {
    byUniversalIdentifier: Object.fromEntries(
      people.map((person) => [
        `target-${person.id}`,
        {
          userWorkspaceId: `uw-${person.id}`,
          roleId: `role-${person.role}`,
          isSystemSideEffect: false,
        },
      ]),
    ),
  },
  flatWorkspaceMemberMaps: {
    idByUserWorkspaceId: Object.fromEntries(
      people.map((person) => [`uw-${person.id}`, person.id]),
    ),
    byId: Object.fromEntries(
      people.map((person) => [
        person.id,
        {
          id: person.id,
          name: { firstName: person.first, lastName: 'Silva' },
          userEmail: `${person.first.toLowerCase()}@example.com`,
          deletedAt: null,
        },
      ]),
    ),
  },
  objectIdByName: withAuditObject ? { teamRoleChange: 'object-id' } : {},
});

describe('OrbivaTeamService', () => {
  let service: OrbivaTeamService;
  let people: Fixture[];
  let withAuditObject: boolean;
  const calls: string[] = [];
  const insert = jest.fn();
  const assignRoleToWorkspaceMember = jest.fn();

  const callerOf = (workspaceMemberId: string) => ({
    workspaceId: WORKSPACE_ID,
    workspaceMemberId,
    userWorkspaceId: `uw-${workspaceMemberId}`,
  });

  beforeEach(async () => {
    people = [
      { id: ELIS, first: 'Elis', role: 'Dono' },
      { id: BRUNO, first: 'Bruno', role: 'Gestor' },
      { id: CARLA, first: 'Carla', role: 'Vendedor' },
      { id: SUPPORT, first: 'Suporte', role: 'Admin' },
    ];
    withAuditObject = true;
    calls.length = 0;
    insert.mockReset().mockImplementation(async () => {
      calls.push('audit');
    });
    assignRoleToWorkspaceMember.mockReset().mockImplementation(
      async ({
        workspaceMemberId,
        roleId,
      }: {
        workspaceMemberId: string;
        roleId: string;
      }) => {
        calls.push('assign');
        people = people.map((person) =>
          person.id === workspaceMemberId
            ? { ...person, role: roleId.replace('role-', '') }
            : person,
        );
      },
    );

    const module = await Test.createTestingModule({
      providers: [
        OrbivaTeamService,
        {
          provide: WorkspaceCacheService,
          useValue: {
            getOrRecompute: jest.fn(async () =>
              buildCache(people, withAuditObject),
            ),
          },
        },
        {
          provide: WorkspaceOrmManager,
          useValue: {
            executeInWorkspaceContext: jest.fn(async (run: () => unknown) => run()),
            getRepositoryWithoutPermissionChecks: jest.fn(() => ({ insert })),
          },
        },
        {
          provide: RoleAssignmentWriteService,
          useValue: { assignRoleToWorkspaceMember },
        },
      ],
    }).compile();

    service = module.get(OrbivaTeamService);
  });

  it('lists the team without the agency support', async () => {
    const view = await service.list(callerOf(ELIS));

    expect(view.canManage).toBe(true);
    expect(view.members.map((member) => member.name)).toEqual([
      'Bruno Silva',
      'Carla Silva',
      'Elis Silva',
    ]);
  });

  it('writes the audit record before the change, then assigns as the caller', async () => {
    const result = await service.setRole(callerOf(ELIS), {
      workspaceMemberId: CARLA,
      roleUniversalIdentifier: ATTENDANT,
    });

    expect(result).toEqual({
      ok: true,
      value: {
        id: CARLA,
        name: 'Carla Silva',
        email: 'carla@example.com',
        roleLabel: 'Atendente',
        canChange: true,
      },
    });
    expect(calls).toEqual(['audit', 'assign']);
    expect(insert).toHaveBeenCalledWith({
      name: 'Carla Silva: Vendedor → Atendente',
      changedByName: 'Elis Silva',
      changedByMemberId: ELIS,
      memberName: 'Carla Silva',
      memberId: CARLA,
      fromRole: 'Vendedor',
      toRole: 'Atendente',
    });
    expect(assignRoleToWorkspaceMember).toHaveBeenCalledWith({
      workspaceId: WORKSPACE_ID,
      workspaceMemberId: CARLA,
      roleId: 'role-Atendente',
      actingUserWorkspaceId: `uw-${ELIS}`,
    });
  });

  it.each([
    [null],
    [{}],
    [{ workspaceMemberId: 'carla', roleUniversalIdentifier: ATTENDANT }],
    [{ workspaceMemberId: CARLA, roleUniversalIdentifier: 7 }],
  ])('refuses a malformed request %j without writing', async (body) => {
    expect(await service.setRole(callerOf(ELIS), body)).toEqual({
      ok: false,
      refusal: { status: 400, message: ORBIVA_TEAM_MESSAGES.invalidRequest },
    });
    expect(calls).toEqual([]);
  });

  it.each([
    {
      label: 'a Gestor',
      caller: BRUNO,
      target: CARLA,
      role: ATTENDANT,
      status: 403,
      message: ORBIVA_TEAM_MESSAGES.notOwner,
    },
    {
      label: 'a Vendedor',
      caller: CARLA,
      target: BRUNO,
      role: ATTENDANT,
      status: 403,
      message: ORBIVA_TEAM_MESSAGES.notOwner,
    },
    {
      label: 'the support target',
      caller: ELIS,
      target: SUPPORT,
      role: SALESPERSON,
      status: 403,
      message: ORBIVA_TEAM_MESSAGES.notChangeable,
    },
    {
      label: 'self',
      caller: ELIS,
      target: ELIS,
      role: MANAGER,
      status: 403,
      message: ORBIVA_TEAM_MESSAGES.self,
    },
    {
      label: 'the Admin role',
      caller: ELIS,
      target: CARLA,
      role: STANDARD_ROLE.admin.universalIdentifier,
      status: 400,
      message: ORBIVA_TEAM_MESSAGES.invalidRole,
    },
  ])(
    'refuses $label without writing',
    async ({ caller, target, role, status, message }) => {
      expect(
        await service.setRole(callerOf(caller), {
          workspaceMemberId: target,
          roleUniversalIdentifier: role,
        }),
      ).toEqual({ ok: false, refusal: { status, message } });
      expect(calls).toEqual([]);
    },
  );

  it('gives a client role to a member holding Twenty\'s Member role', async () => {
    people.push({ id: BIA, first: 'Bia', role: 'Member' });

    const result = await service.setRole(callerOf(ELIS), {
      workspaceMemberId: BIA,
      roleUniversalIdentifier: SALESPERSON,
    });

    expect(result.ok).toBe(true);
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Bia Silva: Membro → Vendedor',
        fromRole: 'Membro',
        toRole: 'Vendedor',
      }),
    );
  });

  it('writes nothing when the role is already the one asked', async () => {
    const result = await service.setRole(callerOf(ELIS), {
      workspaceMemberId: CARLA,
      roleUniversalIdentifier: SALESPERSON,
    });

    expect(result.ok).toBe(true);
    expect(calls).toEqual([]);
  });

  it('changes nothing without the audit object (orbiva-base older than 0.18)', async () => {
    withAuditObject = false;

    expect(
      await service.setRole(callerOf(ELIS), {
        workspaceMemberId: CARLA,
        roleUniversalIdentifier: ATTENDANT,
      }),
    ).toEqual({
      ok: false,
      refusal: { status: 409, message: ORBIVA_TEAM_MESSAGES.unavailable },
    });
    expect(calls).toEqual([]);
  });

  it('answers a generic failure when the core refuses the assignment', async () => {
    assignRoleToWorkspaceMember.mockRejectedValueOnce(new Error('boom'));

    expect(
      await service.setRole(callerOf(ELIS), {
        workspaceMemberId: CARLA,
        roleUniversalIdentifier: ATTENDANT,
      }),
    ).toEqual({
      ok: false,
      refusal: { status: 500, message: ORBIVA_TEAM_MESSAGES.failed },
    });
  });

  it('two Donos demoting each other at once: the second is refused, a Dono remains', async () => {
    people.push({ id: BIA, first: 'Bia', role: 'Dono' });

    const [first, second] = await Promise.all([
      service.setRole(callerOf(ELIS), {
        workspaceMemberId: BIA,
        roleUniversalIdentifier: MANAGER,
      }),
      service.setRole(callerOf(BIA), {
        workspaceMemberId: ELIS,
        roleUniversalIdentifier: MANAGER,
      }),
    ]);

    expect(first.ok).toBe(true);
    expect(second).toEqual({
      ok: false,
      refusal: { status: 403, message: ORBIVA_TEAM_MESSAGES.notOwner },
    });
    expect(people.filter((person) => person.role === 'Dono')).toHaveLength(1);
  });
});
