import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { TWENTY_STANDARD_APPLICATION_UNIVERSAL_IDENTIFIER } from 'twenty-shared/application';

import { CoreEntityCacheService } from 'src/engine/core-entity-cache/services/core-entity-cache.service';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { OrbivaAdminWorkspaceRoleService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-role.service';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { RoleAssignmentWriteService } from 'src/engine/permissions/role-assignment/role-assignment-write.service';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { STANDARD_ROLE } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-role.constant';

const WORKSPACE_ID = '7f1c2b4e-1111-4a3b-9c2d-000000000001';
const CUSTOM_APPLICATION_ID = 'custom-application-id';
const APP_ROLE_UNIVERSAL_IDENTIFIER = '9b1d0c3e-2222-4f5a-8b6c-000000000002';

const ADMIN_ROLE = {
  id: 'admin-role-id',
  universalIdentifier: STANDARD_ROLE.admin.universalIdentifier,
  label: 'Admin',
  applicationId: 'standard-application-id',
  applicationUniversalIdentifier:
    TWENTY_STANDARD_APPLICATION_UNIVERSAL_IDENTIFIER,
  canBeAssignedToUsers: true,
};
const APP_ROLE = {
  id: 'app-role-id',
  universalIdentifier: APP_ROLE_UNIVERSAL_IDENTIFIER,
  label: 'Owner',
  applicationId: 'orbiva-base-application-id',
  applicationUniversalIdentifier: 'orbiva-base-universal-identifier',
  canBeAssignedToUsers: true,
};
const CUSTOM_ROLE = {
  id: 'custom-role-id',
  universalIdentifier: '9b1d0c3e-4444-4f5a-8b6c-000000000004',
  label: 'Custom',
  applicationId: CUSTOM_APPLICATION_ID,
  applicationUniversalIdentifier: CUSTOM_APPLICATION_ID,
  canBeAssignedToUsers: false,
};

const OWNER_USER_ID = 'owner-user-id';
const SUPPORT_USER_ID = 'support-user-id';

type RoleTargetFixture = { userWorkspaceId: string; roleId: string };

const buildCache = (roleTargets: RoleTargetFixture[]) => ({
  flatRoleMaps: {
    byUniversalIdentifier: Object.fromEntries(
      [ADMIN_ROLE, APP_ROLE, CUSTOM_ROLE].map((role) => [
        role.universalIdentifier,
        role,
      ]),
    ),
  },
  flatRoleTargetMaps: {
    byUniversalIdentifier: Object.fromEntries(
      roleTargets.map((roleTarget, index) => [
        `role-target-${index}`,
        { ...roleTarget, isSystemSideEffect: false },
      ]),
    ),
  },
  flatWorkspaceMemberMaps: {
    idByUserId: {
      [OWNER_USER_ID]: 'owner-member-id',
      [SUPPORT_USER_ID]: 'support-member-id',
    },
    userWorkspaceIdByUserId: {
      [OWNER_USER_ID]: 'owner-user-workspace-id',
      [SUPPORT_USER_ID]: 'support-user-workspace-id',
    },
  },
});

describe('OrbivaAdminWorkspaceRoleService', () => {
  const queryService = { findOneOrThrow: jest.fn() };
  const workspaceCacheService = { getOrRecompute: jest.fn() };
  const roleAssignmentWriteService = {
    assignRoleToWorkspaceMember: jest.fn(),
    assertRoleAssignableToUsersOrThrow: jest.fn(),
  };
  const workspaceRepository = { update: jest.fn() };
  const coreEntityCacheService = { invalidate: jest.fn() };
  let service: OrbivaAdminWorkspaceRoleService;

  const givenRoleTargets = (roleTargets: RoleTargetFixture[]) =>
    workspaceCacheService.getOrRecompute.mockResolvedValue(
      buildCache(roleTargets),
    );

  beforeEach(async () => {
    queryService.findOneOrThrow.mockResolvedValue({
      id: WORKSPACE_ID,
      workspaceCustomApplicationId: CUSTOM_APPLICATION_ID,
    });
    givenRoleTargets([
      { userWorkspaceId: 'owner-user-workspace-id', roleId: ADMIN_ROLE.id },
      { userWorkspaceId: 'support-user-workspace-id', roleId: ADMIN_ROLE.id },
    ]);

    const testingModule = await Test.createTestingModule({
      providers: [
        OrbivaAdminWorkspaceRoleService,
        { provide: OrbivaAdminWorkspaceQueryService, useValue: queryService },
        { provide: WorkspaceCacheService, useValue: workspaceCacheService },
        {
          provide: RoleAssignmentWriteService,
          useValue: roleAssignmentWriteService,
        },
        {
          provide: getRepositoryToken(WorkspaceEntity),
          useValue: workspaceRepository,
        },
        { provide: CoreEntityCacheService, useValue: coreEntityCacheService },
      ],
    }).compile();

    service = testingModule.get(OrbivaAdminWorkspaceRoleService);
  });

  it('assigns an app-declared role found by universal identifier', async () => {
    const result = await service.assignRole(
      WORKSPACE_ID,
      OWNER_USER_ID,
      APP_ROLE_UNIVERSAL_IDENTIFIER,
    );

    expect(
      roleAssignmentWriteService.assignRoleToWorkspaceMember,
    ).toHaveBeenCalledWith({
      workspaceId: WORKSPACE_ID,
      workspaceMemberId: 'owner-member-id',
      roleId: APP_ROLE.id,
    });
    expect(result).toEqual({
      workspaceId: WORKSPACE_ID,
      userId: OWNER_USER_ID,
      roleUniversalIdentifier: APP_ROLE_UNIVERSAL_IDENTIFIER,
      roleLabel: 'Owner',
    });
  });

  it('answers 404 for a role that exists only in another workspace', async () => {
    await expect(
      service.assignRole(
        WORKSPACE_ID,
        OWNER_USER_ID,
        '9b1d0c3e-9999-4f5a-8b6c-000000000009',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      roleAssignmentWriteService.assignRoleToWorkspaceMember,
    ).not.toHaveBeenCalled();
  });

  it('answers 404 when the user is not a member of the workspace', async () => {
    await expect(
      service.assignRole(
        WORKSPACE_ID,
        'stranger-user-id',
        APP_ROLE_UNIVERSAL_IDENTIFIER,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      roleAssignmentWriteService.assignRoleToWorkspaceMember,
    ).not.toHaveBeenCalled();
  });

  it('answers 404 for an unknown workspace', async () => {
    queryService.findOneOrThrow.mockRejectedValue(new NotFoundException());

    await expect(
      service.assignRole(
        WORKSPACE_ID,
        OWNER_USER_ID,
        APP_ROLE_UNIVERSAL_IDENTIFIER,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(workspaceCacheService.getOrRecompute).not.toHaveBeenCalled();
  });

  it('answers 400 when the role cannot be assigned to users', async () => {
    await expect(
      service.assignRole(
        WORKSPACE_ID,
        OWNER_USER_ID,
        CUSTOM_ROLE.universalIdentifier,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(
      roleAssignmentWriteService.assignRoleToWorkspaceMember,
    ).not.toHaveBeenCalled();
  });

  it('answers 409 when the member is the last Admin of the workspace', async () => {
    givenRoleTargets([
      { userWorkspaceId: 'owner-user-workspace-id', roleId: ADMIN_ROLE.id },
      { userWorkspaceId: 'support-user-workspace-id', roleId: APP_ROLE.id },
    ]);

    await expect(
      service.assignRole(
        WORKSPACE_ID,
        OWNER_USER_ID,
        APP_ROLE_UNIVERSAL_IDENTIFIER,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      roleAssignmentWriteService.assignRoleToWorkspaceMember,
    ).not.toHaveBeenCalled();
  });

  it('allows demoting an Admin when another Admin remains', async () => {
    await service.assignRole(
      WORKSPACE_ID,
      OWNER_USER_ID,
      APP_ROLE_UNIVERSAL_IDENTIFIER,
    );

    expect(
      roleAssignmentWriteService.assignRoleToWorkspaceMember,
    ).toHaveBeenCalledTimes(1);
  });

  it('keeps the last Admin when the role assigned is Admin again', async () => {
    givenRoleTargets([
      { userWorkspaceId: 'owner-user-workspace-id', roleId: ADMIN_ROLE.id },
    ]);

    await expect(
      service.assignRole(
        WORKSPACE_ID,
        OWNER_USER_ID,
        STANDARD_ROLE.admin.universalIdentifier,
      ),
    ).resolves.toMatchObject({ roleLabel: 'Admin' });
  });

  it('lists the roles of the workspace with isAppRole', async () => {
    await expect(service.listRoles(WORKSPACE_ID)).resolves.toEqual([
      {
        universalIdentifier: STANDARD_ROLE.admin.universalIdentifier,
        label: 'Admin',
        isAppRole: false,
        canBeAssignedToUsers: true,
      },
      {
        universalIdentifier: CUSTOM_ROLE.universalIdentifier,
        label: 'Custom',
        isAppRole: false,
        canBeAssignedToUsers: false,
      },
      {
        universalIdentifier: APP_ROLE_UNIVERSAL_IDENTIFIER,
        label: 'Owner',
        isAppRole: true,
        canBeAssignedToUsers: true,
      },
    ]);
    expect(workspaceCacheService.getOrRecompute).toHaveBeenCalledWith(
      WORKSPACE_ID,
      expect.arrayContaining(['flatRoleMaps']),
    );
  });

  describe('setDefaultRole', () => {
    it('makes an app role the role of members who join without one', async () => {
      await expect(
        service.setDefaultRole(WORKSPACE_ID, APP_ROLE_UNIVERSAL_IDENTIFIER),
      ).resolves.toEqual({
        workspaceId: WORKSPACE_ID,
        roleUniversalIdentifier: APP_ROLE_UNIVERSAL_IDENTIFIER,
        roleLabel: 'Owner',
      });
      expect(
        roleAssignmentWriteService.assertRoleAssignableToUsersOrThrow,
      ).toHaveBeenCalledWith({ roleId: APP_ROLE.id, workspaceId: WORKSPACE_ID });
      expect(workspaceRepository.update).toHaveBeenCalledWith(WORKSPACE_ID, {
        defaultRoleId: APP_ROLE.id,
      });
      expect(coreEntityCacheService.invalidate).toHaveBeenCalledWith(
        'workspaceEntity',
        WORKSPACE_ID,
      );
    });

    it('answers 404 for a role that is not in the workspace', async () => {
      await expect(
        service.setDefaultRole(
          WORKSPACE_ID,
          '9b1d0c3e-9999-4f5a-8b6c-000000000009',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(workspaceRepository.update).not.toHaveBeenCalled();
    });

    it('answers 400 for a role that cannot be given to users', async () => {
      await expect(
        service.setDefaultRole(WORKSPACE_ID, CUSTOM_ROLE.universalIdentifier),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(workspaceRepository.update).not.toHaveBeenCalled();
    });

    it('changes nothing when the core refuses the role', async () => {
      roleAssignmentWriteService.assertRoleAssignableToUsersOrThrow.mockRejectedValueOnce(
        new Error('not entitled'),
      );

      await expect(
        service.setDefaultRole(WORKSPACE_ID, APP_ROLE_UNIVERSAL_IDENTIFIER),
      ).rejects.toThrow('not entitled');
      expect(workspaceRepository.update).not.toHaveBeenCalled();
    });
  });
});
