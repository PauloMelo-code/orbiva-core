import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { isNonEmptyString } from '@sniptt/guards';
import { isDefined } from 'twenty-shared/utils';
import { QueryFailedError, Repository } from 'typeorm';

import { CoreEntityCacheService } from 'src/engine/core-entity-cache/services/core-entity-cache.service';
import { DomainServerConfigService } from 'src/engine/core-modules/domain/domain-server-config/services/domain-server-config.service';
import { type OrbivaAdminWorkspaceDto } from 'src/engine/core-modules/orbiva/admin/dtos/orbiva-admin-workspace.dto';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { PublicDomainEntity } from 'src/engine/core-modules/public-domain/public-domain.entity';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { POSTGRESQL_ERROR_CODES } from 'src/engine/workspace-query-executor/constants/postgres-error-codes.constants';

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
    private readonly domainServerConfigService: DomainServerConfigService,
  ) {}

  async setCustomDomain(
    workspaceId: string,
    customDomain: string | null,
  ): Promise<OrbivaAdminWorkspaceDto> {
    await this.orbivaAdminWorkspaceQueryService.findOneOrThrow(workspaceId);

    const normalizedCustomDomain = isDefined(customDomain)
      ? this.normalizeDomainOrThrow(customDomain)
      : null;

    if (isDefined(normalizedCustomDomain)) {
      this.assertNotServerDomainOrThrow(normalizedCustomDomain);
      await this.assertDomainIsFreeOrThrow(workspaceId, normalizedCustomDomain);
    }

    try {
      await this.workspaceRepository.update(workspaceId, {
        customDomain: normalizedCustomDomain,
        isCustomDomainEnabled: isDefined(normalizedCustomDomain),
      });
    } catch (error) {
      // Two concurrent calls can pass the check above for the same domain.
      if (
        error instanceof QueryFailedError &&
        (error as QueryFailedError & { code?: string }).code ===
          POSTGRESQL_ERROR_CODES.UNIQUE_VIOLATION
      ) {
        throw new ConflictException('Domain already used by another workspace');
      }

      throw error;
    }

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

  // Stored as the punycode, lower-case host the router compares against the request hostname.
  private normalizeDomainOrThrow(customDomain: string): string {
    if (/[\s:/\\@?#]/.test(customDomain)) {
      throw new BadRequestException('customDomain must be a bare hostname');
    }

    let hostname: string;

    try {
      hostname = new URL(`http://${customDomain}`).hostname;
    } catch {
      throw new BadRequestException('customDomain must be a bare hostname');
    }

    const normalizedDomain = hostname.endsWith('.')
      ? hostname.slice(0, -1)
      : hostname;

    if (!isNonEmptyString(normalizedDomain)) {
      throw new BadRequestException('customDomain must be a bare hostname');
    }

    return normalizedDomain;
  }

  private assertNotServerDomainOrThrow(domain: string): void {
    const serverDomains = [
      this.domainServerConfigService.getFrontUrl().hostname.toLowerCase(),
      this.domainServerConfigService.getPublicBaseHostnameOrUndefined(),
    ].filter(isNonEmptyString);

    if (
      serverDomains.some(
        (serverDomain) =>
          domain === serverDomain || domain.endsWith(`.${serverDomain}`),
      )
    ) {
      throw new BadRequestException(
        'customDomain must not be the server domain or one of its subdomains',
      );
    }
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
