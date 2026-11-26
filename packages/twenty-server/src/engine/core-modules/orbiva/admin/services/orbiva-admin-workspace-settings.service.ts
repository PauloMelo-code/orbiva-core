import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { isDefined } from 'twenty-shared/utils';
import { Repository } from 'typeorm';

import { CoreEntityCacheService } from 'src/engine/core-entity-cache/services/core-entity-cache.service';
import { type OrbivaAdminWorkspaceDto } from 'src/engine/core-modules/orbiva/admin/dtos/orbiva-admin-workspace.dto';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { PublicDomainEntity } from 'src/engine/core-modules/public-domain/public-domain.entity';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';

@Injectable()
export class OrbivaAdminWorkspaceSettingsService {
  private readonly logger = new Logger(OrbivaAdminWorkspaceSettingsService.name);

  constructor(
    @InjectRepository(WorkspaceEntity)
    private readonly workspaceRepository: Repository<WorkspaceEntity>,
    // A domain must not already route to any other workspace or application.
    // eslint-disable-next-line twenty/prefer-workspace-scoped-repository
    @InjectRepository(PublicDomainEntity)
    private readonly publicDomainRepository: Repository<PublicDomainEntity>,
    private readonly coreEntityCacheService: CoreEntityCacheService,
    private readonly orbivaAdminWorkspaceQueryService: OrbivaAdminWorkspaceQueryService,
  ) {}

  async setCustomDomain(
    workspaceId: string,
    customDomain: string | null,
  ): Promise<OrbivaAdminWorkspaceDto> {
    await this.orbivaAdminWorkspaceQueryService.findOneOrThrow(workspaceId);

    const normalizedCustomDomain = customDomain?.toLowerCase() ?? null;

    if (isDefined(normalizedCustomDomain)) {
      await this.assertDomainIsFreeOrThrow(workspaceId, normalizedCustomDomain);
    }

    await this.workspaceRepository.update(workspaceId, {
      customDomain: normalizedCustomDomain,
      isCustomDomainEnabled: isDefined(normalizedCustomDomain),
    });
    await this.coreEntityCacheService.invalidate('workspaceEntity', workspaceId);
    this.logger.log(`set-custom-domain ${workspaceId}`);

    return this.orbivaAdminWorkspaceQueryService.findOneDtoOrThrow(workspaceId);
  }

  async updateDisplayName(
    workspaceId: string,
    displayName: string,
  ): Promise<OrbivaAdminWorkspaceDto> {
    await this.orbivaAdminWorkspaceQueryService.findOneOrThrow(workspaceId);

    const trimmedDisplayName = displayName.trim();

    if (trimmedDisplayName.length === 0) {
      throw new BadRequestException('displayName must not be blank');
    }

    await this.workspaceRepository.update(workspaceId, {
      displayName: trimmedDisplayName,
    });
    await this.coreEntityCacheService.invalidate('workspaceEntity', workspaceId);
    this.logger.log(`update-workspace ${workspaceId}`);

    return this.orbivaAdminWorkspaceQueryService.findOneDtoOrThrow(workspaceId);
  }

  private async assertDomainIsFreeOrThrow(
    workspaceId: string,
    domain: string,
  ): Promise<void> {
    const workspaceWithDomain = await this.workspaceRepository.findOne({
      where: { customDomain: domain },
      withDeleted: true,
    });

    if (isDefined(workspaceWithDomain) && workspaceWithDomain.id !== workspaceId) {
      throw new ConflictException('Domain already used by another workspace');
    }

    const publicDomain = await this.publicDomainRepository.findOne({
      where: { domain },
    });

    if (isDefined(publicDomain)) {
      throw new ConflictException('Domain already used as a public domain');
    }
  }
}
