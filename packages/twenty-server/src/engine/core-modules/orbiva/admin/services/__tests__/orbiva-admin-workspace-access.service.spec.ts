import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { WorkspaceActivationStatus } from 'twenty-shared/workspace';

import { ApiKeyService } from 'src/engine/core-modules/api-key/services/api-key.service';
import { CreateOrbivaApiKeyInput } from 'src/engine/core-modules/orbiva/admin/dtos/create-orbiva-api-key.input';
import { OrbivaAdminWorkspaceAccessService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-access.service';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { WorkspaceService } from 'src/engine/core-modules/workspace/services/workspace.service';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

const WORKSPACE_ID = '7f1c2b4e-1111-4a3b-9c2d-000000000001';

const ROLE_UNIVERSAL_IDENTIFIER = '9b1d0c3e-2222-4f5a-8b6c-000000000002';

const API_KEY_INPUT = {
  name: 'Agency panel',
  roleUniversalIdentifier: ROLE_UNIVERSAL_IDENTIFIER,
  expiresInDays: 30,
};

const givenRolesInWorkspace = (
  workspaceCacheService: { getOrRecompute: jest.Mock },
  roles: { id: string; universalIdentifier: string; canBeAssignedToApiKeys: boolean }[],
) =>
  workspaceCacheService.getOrRecompute.mockResolvedValue({
    flatRoleMaps: {
      byUniversalIdentifier: Object.fromEntries(
        roles.map((role) => [role.universalIdentifier, role]),
      ),
    },
  });

describe('OrbivaAdminWorkspaceAccessService', () => {
  const queryService = { findOneOrThrow: jest.fn() };
  const workspaceService = {
    suspendWorkspace: jest.fn(),
    reactivateWorkspace: jest.fn(),
  };
  const apiKeyService = {
    create: jest.fn(),
    generateApiKeyToken: jest.fn(),
    findActiveByWorkspaceId: jest.fn(),
    revoke: jest.fn(),
  };
  const workspaceCacheService = { getOrRecompute: jest.fn() };
  let service: OrbivaAdminWorkspaceAccessService;

  beforeEach(async () => {
    queryService.findOneOrThrow.mockResolvedValue({
      id: WORKSPACE_ID,
      activationStatus: WorkspaceActivationStatus.ACTIVE,
    });

    const testingModule = await Test.createTestingModule({
      providers: [
        OrbivaAdminWorkspaceAccessService,
        { provide: OrbivaAdminWorkspaceQueryService, useValue: queryService },
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: ApiKeyService, useValue: apiKeyService },
        { provide: WorkspaceCacheService, useValue: workspaceCacheService },
      ],
    }).compile();

    service = testingModule.get(OrbivaAdminWorkspaceAccessService);
  });

  it('answers 404 for a role universal identifier unknown in this workspace', async () => {
    givenRolesInWorkspace(workspaceCacheService, [
      {
        id: 'member-role-id',
        universalIdentifier: '9b1d0c3e-3333-4f5a-8b6c-000000000003',
        canBeAssignedToApiKeys: true,
      },
    ]);

    await expect(
      service.createApiKey(WORKSPACE_ID, API_KEY_INPUT),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(workspaceCacheService.getOrRecompute).toHaveBeenCalledWith(
      WORKSPACE_ID,
      ['flatRoleMaps'],
    );
    expect(apiKeyService.create).not.toHaveBeenCalled();
  });

  it('refuses a role that cannot be assigned to api keys with 400', async () => {
    givenRolesInWorkspace(workspaceCacheService, [
      {
        id: 'admin-role-id',
        universalIdentifier: ROLE_UNIVERSAL_IDENTIFIER,
        canBeAssignedToApiKeys: false,
      },
    ]);

    await expect(
      service.createApiKey(WORKSPACE_ID, API_KEY_INPUT),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(apiKeyService.create).not.toHaveBeenCalled();
  });

  it('creates the key with the role found by universal identifier and returns its token once', async () => {
    jest.setSystemTime(new Date('2026-03-01T00:00:00.000Z'));
    givenRolesInWorkspace(workspaceCacheService, [
      {
        id: 'admin-role-id',
        universalIdentifier: ROLE_UNIVERSAL_IDENTIFIER,
        canBeAssignedToApiKeys: true,
      },
    ]);
    apiKeyService.create.mockResolvedValue({ id: 'api-key-id' });
    apiKeyService.generateApiKeyToken.mockResolvedValue({ token: 'jwt-token' });

    const result = await service.createApiKey(WORKSPACE_ID, API_KEY_INPUT);

    const expectedExpiresAt = new Date('2026-03-31T00:00:00.000Z');

    expect(apiKeyService.create).toHaveBeenCalledWith({
      name: 'Agency panel',
      expiresAt: expectedExpiresAt,
      workspaceId: WORKSPACE_ID,
      roleId: 'admin-role-id',
    });
    expect(apiKeyService.generateApiKeyToken).toHaveBeenCalledTimes(1);
    expect(apiKeyService.generateApiKeyToken).toHaveBeenCalledWith(
      WORKSPACE_ID,
      'api-key-id',
      expectedExpiresAt,
    );
    expect(result).toEqual({
      apiKeyId: 'api-key-id',
      token: 'jwt-token',
      expiresAt: '2026-03-31T00:00:00.000Z',
    });
  });

  it('revokes only the other active keys with the same name when asked to', async () => {
    givenRolesInWorkspace(workspaceCacheService, [
      {
        id: 'admin-role-id',
        universalIdentifier: ROLE_UNIVERSAL_IDENTIFIER,
        canBeAssignedToApiKeys: true,
      },
    ]);
    apiKeyService.create.mockResolvedValue({ id: 'new-key-id' });
    apiKeyService.generateApiKeyToken.mockResolvedValue({ token: 'jwt-token' });
    apiKeyService.findActiveByWorkspaceId.mockResolvedValue([
      { id: 'lost-key-id', name: 'Agency panel' },
      { id: 'new-key-id', name: 'Agency panel' },
      { id: 'client-key-id', name: 'Client integration' },
    ]);
    apiKeyService.revoke.mockClear();

    await service.createApiKey(WORKSPACE_ID, {
      ...API_KEY_INPUT,
      revokeOthersWithSameName: true,
    });

    expect(apiKeyService.revoke).toHaveBeenCalledTimes(1);
    expect(apiKeyService.revoke).toHaveBeenCalledWith(
      'lost-key-id',
      WORKSPACE_ID,
    );
  });

  it('leaves every other key alone by default', async () => {
    givenRolesInWorkspace(workspaceCacheService, [
      {
        id: 'admin-role-id',
        universalIdentifier: ROLE_UNIVERSAL_IDENTIFIER,
        canBeAssignedToApiKeys: true,
      },
    ]);
    apiKeyService.create.mockResolvedValue({ id: 'new-key-id' });
    apiKeyService.generateApiKeyToken.mockResolvedValue({ token: 'jwt-token' });
    apiKeyService.revoke.mockClear();

    await service.createApiKey(WORKSPACE_ID, API_KEY_INPUT);

    expect(apiKeyService.revoke).not.toHaveBeenCalled();
  });

  const givenStatusThen = (
    activationStatus: WorkspaceActivationStatus,
    statusAfterCall: WorkspaceActivationStatus,
  ) => {
    queryService.findOneOrThrow
      .mockReset()
      .mockResolvedValueOnce({ id: WORKSPACE_ID, activationStatus })
      .mockResolvedValue({
        id: WORKSPACE_ID,
        activationStatus: statusAfterCall,
      });
  };

  it.each([
    WorkspaceActivationStatus.ACTIVE,
    WorkspaceActivationStatus.CREATED,
  ])('suspends a %s workspace through upstream', async (activationStatus) => {
    givenStatusThen(activationStatus, WorkspaceActivationStatus.SUSPENDED);

    await expect(service.suspend(WORKSPACE_ID)).resolves.toEqual({
      workspaceId: WORKSPACE_ID,
      activationStatus: WorkspaceActivationStatus.SUSPENDED,
    });
    expect(workspaceService.suspendWorkspace).toHaveBeenCalledWith(WORKSPACE_ID);
  });

  it('answers 200 for an already suspended workspace without calling upstream again', async () => {
    givenStatusThen(
      WorkspaceActivationStatus.SUSPENDED,
      WorkspaceActivationStatus.SUSPENDED,
    );

    await expect(service.suspend(WORKSPACE_ID)).resolves.toEqual({
      workspaceId: WORKSPACE_ID,
      activationStatus: WorkspaceActivationStatus.SUSPENDED,
    });
    expect(workspaceService.suspendWorkspace).not.toHaveBeenCalled();
  });

  it.each([
    WorkspaceActivationStatus.PENDING_CREATION,
    WorkspaceActivationStatus.ONGOING_CREATION,
    WorkspaceActivationStatus.INACTIVE,
  ])('refuses to suspend a %s workspace with 409', async (activationStatus) => {
    givenStatusThen(activationStatus, activationStatus);

    await expect(service.suspend(WORKSPACE_ID)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(workspaceService.suspendWorkspace).not.toHaveBeenCalled();
  });

  it('reactivates a suspended workspace through upstream', async () => {
    givenStatusThen(
      WorkspaceActivationStatus.SUSPENDED,
      WorkspaceActivationStatus.ACTIVE,
    );

    await expect(service.reactivate(WORKSPACE_ID)).resolves.toEqual({
      workspaceId: WORKSPACE_ID,
      activationStatus: WorkspaceActivationStatus.ACTIVE,
    });
    expect(workspaceService.reactivateWorkspace).toHaveBeenCalledWith(
      WORKSPACE_ID,
    );
  });

  it('answers 200 for an already active workspace without calling upstream', async () => {
    givenStatusThen(
      WorkspaceActivationStatus.ACTIVE,
      WorkspaceActivationStatus.ACTIVE,
    );

    await expect(service.reactivate(WORKSPACE_ID)).resolves.toEqual({
      workspaceId: WORKSPACE_ID,
      activationStatus: WorkspaceActivationStatus.ACTIVE,
    });
    expect(workspaceService.reactivateWorkspace).not.toHaveBeenCalled();
  });

  it.each([
    WorkspaceActivationStatus.PENDING_CREATION,
    WorkspaceActivationStatus.ONGOING_CREATION,
    WorkspaceActivationStatus.CREATED,
    WorkspaceActivationStatus.INACTIVE,
  ])(
    'refuses to reactivate a %s workspace with 409',
    async (activationStatus) => {
      givenStatusThen(activationStatus, activationStatus);

      await expect(service.reactivate(WORKSPACE_ID)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(workspaceService.reactivateWorkspace).not.toHaveBeenCalled();
    },
  );

  it('requires a UUID roleUniversalIdentifier and no longer accepts roleLabel', async () => {
    const validateInput = (body: object) =>
      validate(plainToInstance(CreateOrbivaApiKeyInput, body), {
        whitelist: true,
        forbidNonWhitelisted: true,
      });

    expect(await validateInput(API_KEY_INPUT)).toHaveLength(0);
    expect(
      await validateInput({ ...API_KEY_INPUT, roleUniversalIdentifier: 'Admin' }),
    ).not.toHaveLength(0);
    expect(
      await validateInput({ ...API_KEY_INPUT, roleLabel: 'Admin' }),
    ).not.toHaveLength(0);
  });

  it('answers 404 for an unknown workspace id', async () => {
    queryService.findOneOrThrow.mockRejectedValue(new NotFoundException());

    await expect(service.suspend(WORKSPACE_ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.createApiKey(WORKSPACE_ID, API_KEY_INPUT),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(workspaceService.suspendWorkspace).not.toHaveBeenCalled();
    expect(apiKeyService.create).not.toHaveBeenCalled();
  });
});
