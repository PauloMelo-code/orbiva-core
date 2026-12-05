import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { WorkspaceActivationStatus } from 'twenty-shared/workspace';

import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';

const buildWorkspace = (overrides: Partial<WorkspaceEntity>) =>
  ({
    id: 'workspace-a',
    displayName: 'Workspace A',
    subdomain: 'workspace-a',
    customDomain: null,
    isCustomDomainEnabled: false,
    isPublicInviteLinkEnabled: false,
    activationStatus: WorkspaceActivationStatus.ACTIVE,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  }) as WorkspaceEntity;

describe('OrbivaAdminWorkspaceQueryService', () => {
  const workspaceRepository = { find: jest.fn(), findOneBy: jest.fn() };
  const queryBuilder = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn(),
  };
  const userWorkspaceRepository = {
    createQueryBuilder: jest.fn(() => queryBuilder),
    count: jest.fn(),
  };
  let service: OrbivaAdminWorkspaceQueryService;

  beforeEach(async () => {
    const testingModule = await Test.createTestingModule({
      providers: [
        OrbivaAdminWorkspaceQueryService,
        {
          provide: getRepositoryToken(WorkspaceEntity),
          useValue: workspaceRepository,
        },
        {
          provide: getRepositoryToken(UserWorkspaceEntity),
          useValue: userWorkspaceRepository,
        },
      ],
    }).compile();

    service = testingModule.get(OrbivaAdminWorkspaceQueryService);
  });

  it('maps the workspace fields ordered by creation date', async () => {
    workspaceRepository.find.mockResolvedValue([
      buildWorkspace({}),
      buildWorkspace({
        id: 'workspace-b',
        displayName: undefined,
        subdomain: 'workspace-b',
        customDomain: 'crm.client-b.com',
        isCustomDomainEnabled: true,
        isPublicInviteLinkEnabled: true,
        activationStatus: WorkspaceActivationStatus.SUSPENDED,
        createdAt: new Date('2026-02-01T00:00:00.000Z'),
      }),
    ]);
    queryBuilder.getRawMany.mockResolvedValue([
      { workspaceId: 'workspace-a', memberCount: '3' },
    ]);

    const result = await service.findAll();

    expect(workspaceRepository.find).toHaveBeenCalledWith({
      order: { createdAt: 'ASC' },
    });
    expect(result).toEqual([
      {
        id: 'workspace-a',
        displayName: 'Workspace A',
        subdomain: 'workspace-a',
        customDomain: null,
        isCustomDomainEnabled: false,
        isPublicInviteLinkEnabled: false,
        activationStatus: 'ACTIVE',
        memberCount: 3,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'workspace-b',
        displayName: null,
        subdomain: 'workspace-b',
        customDomain: 'crm.client-b.com',
        isCustomDomainEnabled: true,
        isPublicInviteLinkEnabled: true,
        activationStatus: 'SUSPENDED',
        memberCount: 0,
        createdAt: '2026-02-01T00:00:00.000Z',
      },
    ]);
  });

  it('counts members of every workspace in one grouped query', async () => {
    workspaceRepository.find.mockResolvedValue([
      buildWorkspace({}),
      buildWorkspace({ id: 'workspace-b', subdomain: 'workspace-b' }),
    ]);
    queryBuilder.getRawMany.mockResolvedValue([]);

    await service.findAll();

    expect(userWorkspaceRepository.createQueryBuilder).toHaveBeenCalledTimes(1);
    expect(queryBuilder.groupBy).toHaveBeenCalledWith(
      'userWorkspace.workspaceId',
    );
    expect(userWorkspaceRepository.count).not.toHaveBeenCalled();
  });

  it('throws NotFoundException for an unknown workspace id', async () => {
    workspaceRepository.findOneBy.mockResolvedValue(null);

    await expect(service.findOneOrThrow('missing-id')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
