import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { QueryFailedError } from 'typeorm';

import { CoreEntityCacheService } from 'src/engine/core-entity-cache/services/core-entity-cache.service';
import { DomainServerConfigService } from 'src/engine/core-modules/domain/domain-server-config/services/domain-server-config.service';
import { SetOrbivaCustomDomainInput } from 'src/engine/core-modules/orbiva/admin/dtos/set-orbiva-custom-domain.input';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { OrbivaAdminWorkspaceSettingsService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-settings.service';
import { PublicDomainEntity } from 'src/engine/core-modules/public-domain/public-domain.entity';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';

const WORKSPACE_ID = '7f1c2b4e-1111-4a3b-9c2d-000000000001';

const validateCustomDomainInput = async (body: object) =>
  validate(plainToInstance(SetOrbivaCustomDomainInput, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

describe('OrbivaAdminWorkspaceSettingsService', () => {
  const workspaceRepository = { update: jest.fn(), findOne: jest.fn() };
  const publicDomainRepository = { findOne: jest.fn() };
  const coreEntityCacheService = { invalidate: jest.fn() };
  const domainServerConfigService = {
    getFrontUrl: jest.fn(),
    getPublicBaseHostnameOrUndefined: jest.fn(),
  };
  const queryService = {
    findOneOrThrow: jest.fn(),
    findOneDtoOrThrow: jest.fn(),
  };
  let service: OrbivaAdminWorkspaceSettingsService;

  beforeEach(async () => {
    workspaceRepository.findOne.mockResolvedValue(null);
    publicDomainRepository.findOne.mockResolvedValue(null);
    queryService.findOneOrThrow.mockResolvedValue({ id: WORKSPACE_ID });
    queryService.findOneDtoOrThrow.mockResolvedValue({ id: WORKSPACE_ID });
    workspaceRepository.update.mockResolvedValue({ affected: 1 });
    domainServerConfigService.getFrontUrl.mockReturnValue(
      new URL('https://orbiva.test'),
    );
    domainServerConfigService.getPublicBaseHostnameOrUndefined.mockReturnValue(
      'orbiva-functions.test',
    );

    const testingModule = await Test.createTestingModule({
      providers: [
        OrbivaAdminWorkspaceSettingsService,
        {
          provide: getRepositoryToken(WorkspaceEntity),
          useValue: workspaceRepository,
        },
        {
          provide: getRepositoryToken(PublicDomainEntity),
          useValue: publicDomainRepository,
        },
        { provide: CoreEntityCacheService, useValue: coreEntityCacheService },
        {
          provide: DomainServerConfigService,
          useValue: domainServerConfigService,
        },
        { provide: OrbivaAdminWorkspaceQueryService, useValue: queryService },
      ],
    }).compile();

    service = testingModule.get(OrbivaAdminWorkspaceSettingsService);
  });

  it('stores the domain, enables it and invalidates the workspace cache', async () => {
    const result = await service.setCustomDomain(
      WORKSPACE_ID,
      'crm.client.com',
    );

    expect(workspaceRepository.update).toHaveBeenCalledWith(WORKSPACE_ID, {
      customDomain: 'crm.client.com',
      isCustomDomainEnabled: true,
    });
    expect(coreEntityCacheService.invalidate).toHaveBeenCalledWith(
      'workspaceEntity',
      WORKSPACE_ID,
    );
    expect(result).toEqual({ id: WORKSPACE_ID });
  });

  it('clears the domain and disables it when null', async () => {
    await service.setCustomDomain(WORKSPACE_ID, null);

    expect(workspaceRepository.update).toHaveBeenCalledWith(WORKSPACE_ID, {
      customDomain: null,
      isCustomDomainEnabled: false,
    });
    expect(workspaceRepository.findOne).not.toHaveBeenCalled();
  });

  it('stores the domain in lower case', async () => {
    await service.setCustomDomain(WORKSPACE_ID, 'CRM.Client.COM');

    expect(workspaceRepository.update).toHaveBeenCalledWith(WORKSPACE_ID, {
      customDomain: 'crm.client.com',
      isCustomDomainEnabled: true,
    });
  });

  it('stores a unicode domain as lower-case punycode', async () => {
    await service.setCustomDomain(WORKSPACE_ID, 'CRM.Açaí.com.br');

    expect(workspaceRepository.update).toHaveBeenCalledWith(WORKSPACE_ID, {
      customDomain: 'crm.xn--aa-4iaz.com.br',
      isCustomDomainEnabled: true,
    });
  });

  it('strips one trailing dot', async () => {
    await service.setCustomDomain(WORKSPACE_ID, 'crm.client.com.');

    expect(workspaceRepository.update).toHaveBeenCalledWith(WORKSPACE_ID, {
      customDomain: 'crm.client.com',
      isCustomDomainEnabled: true,
    });
  });

  it.each([
    'orbiva.test',
    'x.orbiva.test',
    'APP.Orbiva.test.',
    'orbiva-functions.test',
    'a.orbiva-functions.test',
  ])(
    'refuses the server front or public domain %p with 400',
    async (customDomain) => {
      await expect(
        service.setCustomDomain(WORKSPACE_ID, customDomain),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(workspaceRepository.update).not.toHaveBeenCalled();
    },
  );

  it('accepts a domain that only ends with the front domain text', async () => {
    await service.setCustomDomain(WORKSPACE_ID, 'notorbiva.test');

    expect(workspaceRepository.update).toHaveBeenCalled();
  });

  it.each(['x.com:8080', 'user@x.com', 'x.com/path'])(
    'refuses %p reaching the service with 400',
    async (customDomain) => {
      await expect(
        service.setCustomDomain(WORKSPACE_ID, customDomain),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(workspaceRepository.update).not.toHaveBeenCalled();
    },
  );

  it('answers 409 when the database refuses a duplicate domain', async () => {
    workspaceRepository.update.mockRejectedValue(
      Object.assign(
        new QueryFailedError('UPDATE', [], new Error('duplicate key')),
        { code: '23505' },
      ),
    );

    await expect(
      service.setCustomDomain(WORKSPACE_ID, 'crm.client.com'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(coreEntityCacheService.invalidate).not.toHaveBeenCalled();
  });

  it('accepts re-setting the domain the workspace already owns', async () => {
    workspaceRepository.findOne.mockResolvedValue({ id: WORKSPACE_ID });

    await service.setCustomDomain(WORKSPACE_ID, 'crm.client.com');

    expect(workspaceRepository.update).toHaveBeenCalled();
  });

  it('answers 409 without updating when another workspace uses the domain', async () => {
    workspaceRepository.findOne.mockResolvedValue({ id: 'other-workspace-id' });

    await expect(
      service.setCustomDomain(WORKSPACE_ID, 'crm.client.com'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(workspaceRepository.update).not.toHaveBeenCalled();
    expect(coreEntityCacheService.invalidate).not.toHaveBeenCalled();
  });

  it('answers 409 without updating when the domain is a public domain', async () => {
    publicDomainRepository.findOne.mockResolvedValue({ id: 'public-domain-id' });

    await expect(
      service.setCustomDomain(WORKSPACE_ID, 'crm.client.com'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(workspaceRepository.update).not.toHaveBeenCalled();
  });

  it('updates the display name and invalidates the workspace cache', async () => {
    await service.updateDisplayName(WORKSPACE_ID, '  New name ');

    expect(workspaceRepository.update).toHaveBeenCalledWith(WORKSPACE_ID, {
      displayName: 'New name',
    });
    expect(coreEntityCacheService.invalidate).toHaveBeenCalledWith(
      'workspaceEntity',
      WORKSPACE_ID,
    );
  });

  describe('SetOrbivaCustomDomainInput', () => {
    it.each(['https://x.com', 'x.com/a', 'x.com:8080', 'localhost', ''])(
      'refuses %p',
      async (customDomain) => {
        const errors = await validateCustomDomainInput({ customDomain });

        expect(errors).not.toHaveLength(0);
      },
    );

    it('refuses a missing field and extra fields', async () => {
      expect(await validateCustomDomainInput({})).not.toHaveLength(0);
      expect(
        await validateCustomDomainInput({
          customDomain: 'crm.client.com',
          isCustomDomainEnabled: true,
        }),
      ).not.toHaveLength(0);
    });

    it.each(['crm.client.com', 'CRM.Client.COM', 'crm.açaí.com.br', 'crm.client.com.', null])(
      'accepts %p',
      async (customDomain) => {
        expect(await validateCustomDomainInput({ customDomain })).toHaveLength(
          0,
        );
      },
    );
  });
});
