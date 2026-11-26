import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { WorkspaceActivationStatus } from 'twenty-shared/workspace';

import { ApiKeyRoleService } from 'src/engine/core-modules/api-key/services/api-key-role.service';
import { ApiKeyService } from 'src/engine/core-modules/api-key/services/api-key.service';
import { OrbivaAdminWorkspaceAccessService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-access.service';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { WorkspaceService } from 'src/engine/core-modules/workspace/services/workspace.service';

const WORKSPACE_ID = '7f1c2b4e-1111-4a3b-9c2d-000000000001';

const API_KEY_INPUT = {
  name: 'Agency panel',
  roleLabel: 'Admin',
  expiresInDays: 30,
};

describe('OrbivaAdminWorkspaceAccessService', () => {
  const queryService = { findOneOrThrow: jest.fn() };
  const workspaceService = {
    suspendWorkspace: jest.fn(),
    reactivateWorkspace: jest.fn(),
  };
  const apiKeyService = {
    create: jest.fn(),
    generateApiKeyToken: jest.fn(),
  };
  const apiKeyRoleService = { getApiKeyAssignableRoles: jest.fn() };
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
        { provide: ApiKeyRoleService, useValue: apiKeyRoleService },
      ],
    }).compile();

    service = testingModule.get(OrbivaAdminWorkspaceAccessService);
  });

  it('refuses a role that does not exist with 400', async () => {
    apiKeyRoleService.getApiKeyAssignableRoles.mockResolvedValue([
      { id: 'member-role-id', label: 'Member', canBeAssignedToApiKeys: true },
    ]);

    await expect(
      service.createApiKey(WORKSPACE_ID, API_KEY_INPUT),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(apiKeyService.create).not.toHaveBeenCalled();
  });

  it('refuses a role that cannot be assigned to api keys with 400', async () => {
    apiKeyRoleService.getApiKeyAssignableRoles.mockResolvedValue([
      { id: 'admin-role-id', label: 'Admin', canBeAssignedToApiKeys: false },
    ]);

    await expect(
      service.createApiKey(WORKSPACE_ID, API_KEY_INPUT),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(apiKeyService.create).not.toHaveBeenCalled();
  });

  it('creates the key and returns its token once', async () => {
    jest.setSystemTime(new Date('2026-03-01T00:00:00.000Z'));
    apiKeyRoleService.getApiKeyAssignableRoles.mockResolvedValue([
      { id: 'admin-role-id', label: 'Admin', canBeAssignedToApiKeys: true },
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

  it('suspends through WorkspaceService and returns the re-read status', async () => {
    workspaceService.suspendWorkspace.mockResolvedValue(true);
    queryService.findOneOrThrow
      .mockResolvedValueOnce({
        id: WORKSPACE_ID,
        activationStatus: WorkspaceActivationStatus.ACTIVE,
      })
      .mockResolvedValueOnce({
        id: WORKSPACE_ID,
        activationStatus: WorkspaceActivationStatus.SUSPENDED,
      });

    const result = await service.suspend(WORKSPACE_ID);

    expect(workspaceService.suspendWorkspace).toHaveBeenCalledWith(WORKSPACE_ID);
    expect(result).toEqual({
      workspaceId: WORKSPACE_ID,
      activationStatus: WorkspaceActivationStatus.SUSPENDED,
    });
  });

  it('does not throw when suspending an already suspended workspace', async () => {
    workspaceService.suspendWorkspace.mockResolvedValue(false);
    queryService.findOneOrThrow.mockResolvedValue({
      id: WORKSPACE_ID,
      activationStatus: WorkspaceActivationStatus.SUSPENDED,
    });

    await expect(service.suspend(WORKSPACE_ID)).resolves.toEqual({
      workspaceId: WORKSPACE_ID,
      activationStatus: WorkspaceActivationStatus.SUSPENDED,
    });
  });

  it('reactivates through WorkspaceService and returns the re-read status', async () => {
    workspaceService.reactivateWorkspace.mockResolvedValue(true);

    const result = await service.reactivate(WORKSPACE_ID);

    expect(workspaceService.reactivateWorkspace).toHaveBeenCalledWith(
      WORKSPACE_ID,
    );
    expect(result).toEqual({
      workspaceId: WORKSPACE_ID,
      activationStatus: WorkspaceActivationStatus.ACTIVE,
    });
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
