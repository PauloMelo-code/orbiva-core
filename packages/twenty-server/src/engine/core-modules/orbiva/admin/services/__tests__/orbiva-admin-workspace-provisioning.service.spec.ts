import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';

import { WorkspaceActivationStatus } from 'twenty-shared/workspace';
import { In, Not } from 'typeorm';

import { ApplicationService } from 'src/engine/core-modules/application/application.service';
import { ResetPasswordService } from 'src/engine/core-modules/auth/services/reset-password.service';
import { SubdomainManagerService } from 'src/engine/core-modules/domain/subdomain-manager/services/subdomain-manager.service';
import { WorkspaceDomainsService } from 'src/engine/core-modules/domain/workspace-domains/services/workspace-domains.service';
import { OnboardingService } from 'src/engine/core-modules/onboarding/onboarding.service';
import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';
import {
  OrbivaAdminWorkspaceProvisioningService,
  PASSWORD_SETUP_LINK_TTL_MS,
} from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-provisioning.service';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { UserWorkspaceService } from 'src/engine/core-modules/user-workspace/user-workspace.service';
import { UserEntity } from 'src/engine/core-modules/user/user.entity';
import { WorkspaceService } from 'src/engine/core-modules/workspace/services/workspace.service';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { RoleAssignmentWriteService } from 'src/engine/permissions/role-assignment/role-assignment-write.service';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { STANDARD_ROLE } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-role.constant';

const INPUT = {
  displayName: 'Acme',
  subdomain: 'acme',
  ownerEmail: 'owner@acme.com',
  ownerFirstName: 'Ana',
  ownerLastName: 'Lima',
};

const buildUser = (overrides: Partial<UserEntity> = {}) =>
  ({
    id: 'existing-user-id',
    email: 'owner@acme.com',
    firstName: 'Ana',
    lastName: 'Lima',
    isEmailVerified: true,
    disabled: false,
    canImpersonate: false,
    canAccessFullAdminPanel: false,
    passwordHash: null,
    locale: 'en',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  }) as unknown as UserEntity;

describe('OrbivaAdminWorkspaceProvisioningService', () => {
  const queryRunner = {
    manager: {
      save: jest.fn(async (target: unknown, entity: object) =>
        target === UserEntity
          ? {
              id: 'new-user-id',
              locale: 'en',
              createdAt: new Date('2026-01-01T00:00:00.000Z'),
              updatedAt: new Date('2026-01-01T00:00:00.000Z'),
              ...entity,
            }
          : { createdAt: new Date('2026-01-01T00:00:00.000Z'), ...entity },
      ),
    },
  };
  const dataSource = {
    transaction: jest.fn(
      async (callback: (manager: { queryRunner: unknown }) => unknown) =>
        callback({ queryRunner }),
    ),
  };
  const userRepository = {
    findOne: jest.fn(),
    create: jest.fn((entity: object) => entity),
    save: jest.fn(async (entity: object) => ({
      id: 'support-user-id',
      locale: 'en',
      ...entity,
    })),
  };
  const workspaceRepository = {
    findOne: jest.fn(),
    create: jest.fn((entity: object) => entity),
  };
  const applicationService = {
    createWorkspaceCustomApplication: jest.fn(
      async ({ applicationId }: { applicationId: string }) => ({
        universalIdentifier: applicationId,
      }),
    ),
  };
  const userWorkspaceService = {
    create: jest.fn(),
    createWorkspaceMember: jest.fn(),
    checkUserWorkspaceExists: jest.fn(),
    countUserWorkspaces: jest.fn(),
  };
  const config: Record<string, string | undefined> = {};
  const twentyConfigService = { get: jest.fn((key: string) => config[key]) };
  const workspaceCacheService = {
    invalidateAndRecompute: jest.fn(),
    getOrRecompute: jest.fn(),
  };
  const roleAssignmentWriteService = { assignRoleToUserWorkspaces: jest.fn() };
  const userWorkspaceRepository = { count: jest.fn() };
  const onboardingService = {
    setOnboardingConnectAccountPending: jest.fn(),
    setOnboardingCreateProfilePending: jest.fn(),
    setOnboardingInviteTeamPending: jest.fn(),
  };
  const workspaceService = { activateWorkspace: jest.fn() };
  const subdomainManagerService = { validateSubdomainOrThrow: jest.fn() };
  const workspaceDomainsService = {
    getWorkspaceUrls: jest.fn(() => ({
      subdomainUrl: 'https://acme.orbiva.test/',
    })),
    buildWorkspaceURL: jest.fn(
      ({ pathname }: { pathname: string }) =>
        new URL(pathname, 'https://acme.orbiva.test'),
    ),
  };
  const resetPasswordService = { rotatePasswordResetToken: jest.fn() };
  let service: OrbivaAdminWorkspaceProvisioningService;

  beforeEach(async () => {
    userRepository.findOne.mockResolvedValue(null);
    workspaceRepository.findOne.mockResolvedValue(null);
    userWorkspaceService.checkUserWorkspaceExists.mockResolvedValue(null);
    userWorkspaceService.countUserWorkspaces.mockResolvedValue(1);
    userWorkspaceRepository.count.mockResolvedValue(0);
    userWorkspaceService.create.mockImplementation(
      async ({ userId }: { userId: string }) => ({
        id: `${userId}-user-workspace-id`,
      }),
    );
    delete config.ORBIVA_SUPPORT_USER_EMAIL;
    workspaceCacheService.getOrRecompute.mockResolvedValue({
      flatRoleMaps: {
        byUniversalIdentifier: {
          [STANDARD_ROLE.admin.universalIdentifier]: { id: 'admin-role-id' },
        },
      },
      flatRoleTargetMaps: { byUniversalIdentifier: {} },
    });

    const testingModule = await Test.createTestingModule({
      providers: [
        OrbivaAdminWorkspaceProvisioningService,
        { provide: getDataSourceToken(), useValue: dataSource },
        { provide: getRepositoryToken(UserEntity), useValue: userRepository },
        {
          provide: getRepositoryToken(WorkspaceEntity),
          useValue: workspaceRepository,
        },
        {
          provide: getRepositoryToken(UserWorkspaceEntity),
          useValue: userWorkspaceRepository,
        },
        { provide: ApplicationService, useValue: applicationService },
        { provide: UserWorkspaceService, useValue: userWorkspaceService },
        { provide: OnboardingService, useValue: onboardingService },
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: SubdomainManagerService, useValue: subdomainManagerService },
        { provide: WorkspaceDomainsService, useValue: workspaceDomainsService },
        { provide: ResetPasswordService, useValue: resetPasswordService },
        { provide: TwentyConfigService, useValue: twentyConfigService },
        { provide: WorkspaceCacheService, useValue: workspaceCacheService },
        {
          provide: RoleAssignmentWriteService,
          useValue: roleAssignmentWriteService,
        },
      ],
    }).compile();

    service = testingModule.get(OrbivaAdminWorkspaceProvisioningService);
  });

  const savedEntity = (target: unknown) =>
    queryRunner.manager.save.mock.calls.find(([saveTarget]) => {
      return saveTarget === target;
    })?.[1];

  it('creates the user when the email is new, verified and without admin flags', async () => {
    const result = await service.create(INPUT);

    expect(savedEntity(UserEntity)).toEqual({
      email: 'owner@acme.com',
      firstName: 'Ana',
      lastName: 'Lima',
      isEmailVerified: true,
      canImpersonate: false,
      canAccessFullAdminPanel: false,
    });
    expect(result).toMatchObject({
      ownerUserId: 'new-user-id',
      ownerCreated: true,
    });
  });

  it('reuses an existing user and does not change its flags', async () => {
    userRepository.findOne.mockResolvedValue(buildUser());

    const result = await service.create(INPUT);

    expect(savedEntity(UserEntity)).toBeUndefined();
    expect(userWorkspaceService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'existing-user-id',
        isExistingUser: true,
      }),
      queryRunner,
    );
    expect(result).toMatchObject({
      ownerUserId: 'existing-user-id',
      ownerCreated: false,
    });
  });

  it('creates the workspace in PENDING_CREATION, the custom application and the owner membership in one transaction', async () => {
    await service.create(INPUT);

    expect(dataSource.transaction).toHaveBeenCalledTimes(1);

    const savedWorkspace = savedEntity(WorkspaceEntity) as WorkspaceEntity;

    expect(savedWorkspace).toMatchObject({
      subdomain: 'acme',
      displayName: 'Acme',
      activationStatus: WorkspaceActivationStatus.PENDING_CREATION,
    });
    expect(savedWorkspace.inviteHash).toEqual(expect.any(String));
    expect(
      applicationService.createWorkspaceCustomApplication,
    ).toHaveBeenCalledWith(
      {
        workspaceId: savedWorkspace.id,
        applicationId: savedWorkspace.workspaceCustomApplicationId,
      },
      queryRunner,
    );
    expect(userWorkspaceService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'new-user-id',
        workspaceId: savedWorkspace.id,
        applicationUniversalIdentifier:
          savedWorkspace.workspaceCustomApplicationId,
      }),
      queryRunner,
    );
    expect(subdomainManagerService.validateSubdomainOrThrow).toHaveBeenCalledWith(
      'acme',
    );
  });

  it('activates the workspace with the owner as the acting user', async () => {
    const result = await service.create(INPUT);

    expect(workspaceService.activateWorkspace).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'new-user-id',
        email: 'owner@acme.com',
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
      expect.objectContaining({ id: result.workspaceId }),
    );
  });

  it('returns a password setup link valid for 7 days when the owner has no password', async () => {
    jest.setSystemTime(new Date('2026-03-01T12:00:00.000Z'));

    const result = await service.create(INPUT);

    const [{ userId, resetToken }] =
      resetPasswordService.rotatePasswordResetToken.mock.calls[0];

    expect(userId).toBe('new-user-id');
    expect(resetToken.workspaceId).toBe(result.workspaceId);
    expect(resetToken.passwordResetToken).toMatch(/^[0-9a-f]{64}$/);
    expect(resetToken.passwordResetTokenExpiresAt).toEqual(
      new Date(Date.parse('2026-03-01T12:00:00.000Z') + PASSWORD_SETUP_LINK_TTL_MS),
    );
    expect(PASSWORD_SETUP_LINK_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
    expect(result.passwordSetupUrl).toBe(
      `https://acme.orbiva.test/reset-password/${resetToken.passwordResetToken}`,
    );
    expect(result.subdomainUrl).toBe('https://acme.orbiva.test/');
  });

  it('returns passwordSetupUrl null when the owner already has a password', async () => {
    userRepository.findOne.mockResolvedValue(
      buildUser({ passwordHash: 'hashed-password' }),
    );

    const result = await service.create(INPUT);

    expect(result.passwordSetupUrl).toBeNull();
    expect(resetPasswordService.rotatePasswordResetToken).not.toHaveBeenCalled();
  });

  it('resumes activation when the same owner retries a subdomain left in PENDING_CREATION', async () => {
    const pendingWorkspace = {
      id: 'pending-workspace-id',
      subdomain: 'acme',
      activationStatus: WorkspaceActivationStatus.PENDING_CREATION,
    } as WorkspaceEntity;

    userRepository.findOne.mockResolvedValue(buildUser());
    workspaceRepository.findOne.mockResolvedValue(pendingWorkspace);
    userWorkspaceService.checkUserWorkspaceExists.mockResolvedValue({
      id: 'user-workspace-id',
    });

    const result = await service.create(INPUT);

    expect(dataSource.transaction).not.toHaveBeenCalled();
    expect(workspaceService.activateWorkspace).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'existing-user-id' }),
      pendingWorkspace,
    );
    expect(result.workspaceId).toBe('pending-workspace-id');
  });

  it('answers 409 when the subdomain belongs to another workspace', async () => {
    userRepository.findOne.mockResolvedValue(buildUser());
    workspaceRepository.findOne.mockResolvedValue({
      id: 'other-workspace-id',
      subdomain: 'acme',
      activationStatus: WorkspaceActivationStatus.ACTIVE,
    });

    await expect(service.create(INPUT)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(dataSource.transaction).not.toHaveBeenCalled();
    expect(workspaceService.activateWorkspace).not.toHaveBeenCalled();
  });

  const buildWorkspace = (activationStatus: WorkspaceActivationStatus) =>
    ({
      id: 'existing-workspace-id',
      subdomain: 'acme',
      activationStatus,
    }) as WorkspaceEntity;

  const givenOwnerIsMemberOf = (workspace: WorkspaceEntity) => {
    workspaceRepository.findOne.mockResolvedValue(workspace);
    userWorkspaceService.checkUserWorkspaceExists.mockResolvedValue({
      id: 'user-workspace-id',
    });
  };

  it('returns no password link and rotates no token for a pre-existing user', async () => {
    userRepository.findOne.mockResolvedValue(buildUser());

    const result = await service.create(INPUT);

    expect(result).toMatchObject({
      ownerUserId: 'existing-user-id',
      ownerCreated: false,
      passwordSetupUrl: null,
    });
    expect(resetPasswordService.rotatePasswordResetToken).not.toHaveBeenCalled();
  });

  it('refuses a retry by a member of an already active workspace that has other members', async () => {
    userRepository.findOne.mockResolvedValue(buildUser());
    givenOwnerIsMemberOf(buildWorkspace(WorkspaceActivationStatus.ACTIVE));
    userWorkspaceRepository.count.mockResolvedValue(1);

    await expect(service.create(INPUT)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(workspaceService.activateWorkspace).not.toHaveBeenCalled();
    expect(resetPasswordService.rotatePasswordResetToken).not.toHaveBeenCalled();
  });

  it.each(Object.values(WorkspaceActivationStatus))(
    'refuses a non-member claiming an existing subdomain in any status (%s)',
    async (activationStatus) => {
      userRepository.findOne.mockResolvedValue(buildUser());
      workspaceRepository.findOne.mockResolvedValue(
        buildWorkspace(activationStatus),
      );

      await expect(service.create(INPUT)).rejects.toBeInstanceOf(
        ConflictException,
      );

      userRepository.findOne.mockResolvedValue(null);

      await expect(service.create(INPUT)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(dataSource.transaction).not.toHaveBeenCalled();
      expect(workspaceService.activateWorkspace).not.toHaveBeenCalled();
      expect(
        resetPasswordService.rotatePasswordResetToken,
      ).not.toHaveBeenCalled();
    },
  );

  it('returns the existing workspace untouched when its only member retries after activation', async () => {
    userRepository.findOne.mockResolvedValue(buildUser());
    givenOwnerIsMemberOf(buildWorkspace(WorkspaceActivationStatus.ACTIVE));

    const result = await service.create(INPUT);

    expect(result).toEqual({
      workspaceId: 'existing-workspace-id',
      subdomainUrl: 'https://acme.orbiva.test/',
      ownerUserId: 'existing-user-id',
      ownerCreated: false,
      passwordSetupUrl: null,
      supportUserId: null,
    });
    expect(userWorkspaceRepository.count).toHaveBeenCalledWith({
      where: {
        workspaceId: 'existing-workspace-id',
        userId: expect.anything(),
      },
    });
    expect(dataSource.transaction).not.toHaveBeenCalled();
    expect(workspaceService.activateWorkspace).not.toHaveBeenCalled();
    expect(resetPasswordService.rotatePasswordResetToken).not.toHaveBeenCalled();
  });

  it.each([{ canImpersonate: true }, { canAccessFullAdminPanel: true }])(
    'refuses to make a server operator the owner (%p)',
    async (privileges) => {
      userRepository.findOne.mockResolvedValue(buildUser(privileges));

      await expect(service.create(INPUT)).rejects.toBeInstanceOf(
        ConflictException,
      );

      givenOwnerIsMemberOf(
        buildWorkspace(WorkspaceActivationStatus.PENDING_CREATION),
      );

      await expect(service.create(INPUT)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(dataSource.transaction).not.toHaveBeenCalled();
      expect(workspaceService.activateWorkspace).not.toHaveBeenCalled();
      expect(
        resetPasswordService.rotatePasswordResetToken,
      ).not.toHaveBeenCalled();
    },
  );

  it.each([
    { case: 'passwordless, single workspace', user: {}, workspaceCount: 1, expectLink: true },
    { case: 'has another workspace', user: {}, workspaceCount: 2, expectLink: false },
    { case: 'has a password', user: { passwordHash: 'hashed-password' }, workspaceCount: 1, expectLink: false },
  ])(
    'returns a link on resume only for a passwordless user with no other workspace and no privileges ($case)',
    async ({ user, workspaceCount, expectLink }) => {
      userRepository.findOne.mockResolvedValue(buildUser(user));
      givenOwnerIsMemberOf(
        buildWorkspace(WorkspaceActivationStatus.PENDING_CREATION),
      );
      userWorkspaceService.countUserWorkspaces.mockResolvedValue(workspaceCount);

      const result = await service.create(INPUT);

      expect(workspaceService.activateWorkspace).toHaveBeenCalled();
      expect(result.ownerCreated).toBe(false);

      if (expectLink) {
        expect(result.passwordSetupUrl).toMatch(
          /^https:\/\/acme\.orbiva\.test\/reset-password\/[0-9a-f]{64}$/,
        );
        expect(
          resetPasswordService.rotatePasswordResetToken,
        ).toHaveBeenCalledWith(
          expect.objectContaining({ userId: 'existing-user-id' }),
        );
      } else {
        expect(result.passwordSetupUrl).toBeNull();
        expect(
          resetPasswordService.rotatePasswordResetToken,
        ).not.toHaveBeenCalled();
      }
    },
  );

  const SUPPORT_USER = buildUser({
    id: 'support-user-id',
    email: 'suporte@orbiva.test',
  });

  const givenUsers = (users: UserEntity[]) =>
    userRepository.findOne.mockImplementation(
      async ({ where: { email } }: { where: { email: string } }) =>
        users.find((user) => user.email === email) ?? null,
    );

  it('adds the support user as an Admin member when ORBIVA_SUPPORT_USER_EMAIL is set', async () => {
    config.ORBIVA_SUPPORT_USER_EMAIL = ' Suporte@Orbiva.test ';
    givenUsers([SUPPORT_USER]);

    const result = await service.create(INPUT);

    expect(userWorkspaceService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'support-user-id',
        workspaceId: result.workspaceId,
      }),
    );
    expect(userWorkspaceService.createWorkspaceMember).toHaveBeenCalledWith(
      result.workspaceId,
      SUPPORT_USER,
    );
    expect(
      roleAssignmentWriteService.assignRoleToUserWorkspaces,
    ).toHaveBeenCalledWith({
      workspaceId: result.workspaceId,
      userWorkspaceIds: ['support-user-id-user-workspace-id'],
      roleId: 'admin-role-id',
    });
    expect(
      roleAssignmentWriteService.assignRoleToUserWorkspaces.mock
        .invocationCallOrder[0],
    ).toBeGreaterThan(
      workspaceService.activateWorkspace.mock.invocationCallOrder[0],
    );
    expect(result.supportUserId).toBe('support-user-id');
    expect(resetPasswordService.rotatePasswordResetToken).toHaveBeenCalledTimes(
      1,
    );
    expect(resetPasswordService.rotatePasswordResetToken).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'new-user-id' }),
    );
  });

  it('creates the support user when it does not exist, verified and without server privileges', async () => {
    config.ORBIVA_SUPPORT_USER_EMAIL = 'suporte@orbiva.test';

    const result = await service.create(INPUT);

    expect(userRepository.save).toHaveBeenCalledTimes(1);
    expect(userRepository.save.mock.calls[0][0]).toEqual({
      email: 'suporte@orbiva.test',
      firstName: '',
      lastName: '',
      isEmailVerified: true,
      canImpersonate: false,
      canAccessFullAdminPanel: false,
    });
    expect(result.supportUserId).toBe('support-user-id');
    expect(
      resetPasswordService.rotatePasswordResetToken,
    ).not.toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'support-user-id' }),
    );
  });

  it('does nothing extra when ORBIVA_SUPPORT_USER_EMAIL is unset', async () => {
    const result = await service.create(INPUT);

    expect(result.supportUserId).toBeNull();
    expect(userRepository.save).not.toHaveBeenCalled();
    expect(userWorkspaceService.create).toHaveBeenCalledTimes(1);
    expect(
      roleAssignmentWriteService.assignRoleToUserWorkspaces,
    ).not.toHaveBeenCalled();
  });

  it('does not add a second membership when the owner is the support user', async () => {
    config.ORBIVA_SUPPORT_USER_EMAIL = 'owner@acme.com';

    const result = await service.create(INPUT);

    expect(result.supportUserId).toBe(result.ownerUserId);
    expect(userWorkspaceService.create).toHaveBeenCalledTimes(1);
    expect(userRepository.save).not.toHaveBeenCalled();
    expect(
      roleAssignmentWriteService.assignRoleToUserWorkspaces,
    ).not.toHaveBeenCalled();
  });

  it('does not add the support user twice when the creation is retried', async () => {
    config.ORBIVA_SUPPORT_USER_EMAIL = 'suporte@orbiva.test';
    givenUsers([buildUser(), SUPPORT_USER]);
    givenOwnerIsMemberOf(buildWorkspace(WorkspaceActivationStatus.ACTIVE));
    workspaceCacheService.getOrRecompute.mockResolvedValue({
      flatRoleMaps: {
        byUniversalIdentifier: {
          [STANDARD_ROLE.admin.universalIdentifier]: { id: 'admin-role-id' },
        },
      },
      flatRoleTargetMaps: {
        byUniversalIdentifier: {
          'support-role-target': {
            userWorkspaceId: 'user-workspace-id',
            roleId: 'member-role-id',
            isSystemSideEffect: false,
          },
        },
      },
    });

    const result = await service.create(INPUT);

    expect(userWorkspaceRepository.count).toHaveBeenCalledWith({
      where: {
        workspaceId: 'existing-workspace-id',
        userId: Not(In(['existing-user-id', 'support-user-id'])),
      },
    });
    expect(result.supportUserId).toBe('support-user-id');
    expect(userWorkspaceService.create).not.toHaveBeenCalled();
    expect(userRepository.save).not.toHaveBeenCalled();
    expect(
      roleAssignmentWriteService.assignRoleToUserWorkspaces,
    ).not.toHaveBeenCalled();
  });

  it('normalises the owner email to lower case', async () => {
    await service.create({ ...INPUT, ownerEmail: 'Owner@ACME.com' });

    expect(userRepository.findOne).toHaveBeenCalledWith({
      where: { email: 'owner@acme.com' },
    });
    expect(savedEntity(UserEntity)).toMatchObject({
      email: 'owner@acme.com',
    });
  });
});
