import { Test } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';

import { ApplicationService } from 'src/engine/core-modules/application/application.service';
import { ResetPasswordService } from 'src/engine/core-modules/auth/services/reset-password.service';
import { SubdomainManagerService } from 'src/engine/core-modules/domain/subdomain-manager/services/subdomain-manager.service';
import { WorkspaceDomainsService } from 'src/engine/core-modules/domain/workspace-domains/services/workspace-domains.service';
import { OnboardingService } from 'src/engine/core-modules/onboarding/onboarding.service';
import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';
import { OrbivaAdminPasswordLinkService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-password-link.service';
import { OrbivaAdminWorkspaceProvisioningService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-provisioning.service';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { UserWorkspaceService } from 'src/engine/core-modules/user-workspace/user-workspace.service';
import { UserEntity } from 'src/engine/core-modules/user/user.entity';
import { WorkspaceService } from 'src/engine/core-modules/workspace/services/workspace.service';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { RoleAssignmentWriteService } from 'src/engine/permissions/role-assignment/role-assignment-write.service';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { STANDARD_ROLE } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-role.constant';

// Shared by the provisioning specs: mocks of every dependency, reset before each test.
export const INPUT = {
  displayName: 'Acme',
  subdomain: 'acme',
  ownerEmail: 'owner@acme.com',
  ownerFirstName: 'Ana',
  ownerLastName: 'Lima',
};

export const buildUser = (overrides: Partial<UserEntity> = {}) =>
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

export const setupProvisioningTest = () => {
  const queryRunner = {
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    manager: {
      findOne: jest.fn(),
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
    delete config.ORBIVA_DEFAULT_USER_LOCALE;
    queryRunner.manager.findOne.mockResolvedValue(null);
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
        OrbivaAdminPasswordLinkService,
        { provide: OrbivaAdminWorkspaceQueryService, useValue: {} },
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

  return {
    queryRunner,
    dataSource,
    userRepository,
    workspaceRepository,
    applicationService,
    userWorkspaceService,
    config,
    twentyConfigService,
    workspaceCacheService,
    roleAssignmentWriteService,
    userWorkspaceRepository,
    onboardingService,
    workspaceService,
    subdomainManagerService,
    workspaceDomainsService,
    resetPasswordService,
    savedEntity,
    getService: () => service,
  };
};
