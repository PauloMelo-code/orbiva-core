import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import { addDays } from 'date-fns';
import { isDefined } from 'twenty-shared/utils';
import { WorkspaceActivationStatus } from 'twenty-shared/workspace';

import { ApiKeyService } from 'src/engine/core-modules/api-key/services/api-key.service';
import { type CreateOrbivaApiKeyInput } from 'src/engine/core-modules/orbiva/admin/dtos/create-orbiva-api-key.input';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { WorkspaceService } from 'src/engine/core-modules/workspace/services/workspace.service';
import { findFlatEntityByUniversalIdentifier } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-universal-identifier.util';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

export type OrbivaApiKeyCreatedDto = {
  apiKeyId: string;
  token: string;
  expiresAt: string;
};

export type OrbivaWorkspaceActivationDto = {
  workspaceId: string;
  activationStatus: string;
};

// Upstream suspends any status and reactivates CREATED, which would turn a
// half-initialised workspace into an ACTIVE one.
const SUSPENDABLE_STATUSES: string[] = [
  WorkspaceActivationStatus.ACTIVE,
  WorkspaceActivationStatus.CREATED,
];

@Injectable()
// oxlint-disable-next-line twenty/inject-workspace-repository
export class OrbivaAdminWorkspaceAccessService {
  private readonly logger = new Logger(OrbivaAdminWorkspaceAccessService.name);

  constructor(
    private readonly orbivaAdminWorkspaceQueryService: OrbivaAdminWorkspaceQueryService,
    private readonly workspaceService: WorkspaceService,
    private readonly apiKeyService: ApiKeyService,
    private readonly workspaceCacheService: WorkspaceCacheService,
  ) {}

  async createApiKey(
    workspaceId: string,
    input: CreateOrbivaApiKeyInput,
  ): Promise<OrbivaApiKeyCreatedDto> {
    await this.orbivaAdminWorkspaceQueryService.findOneOrThrow(workspaceId);

    // Labels can be renamed by the client's admin; universal identifiers cannot.
    const { flatRoleMaps } = await this.workspaceCacheService.getOrRecompute(
      workspaceId,
      ['flatRoleMaps'],
    );
    const role = findFlatEntityByUniversalIdentifier({
      flatEntityMaps: flatRoleMaps,
      universalIdentifier: input.roleUniversalIdentifier,
    });

    if (!isDefined(role)) {
      throw new NotFoundException(
        `Role ${input.roleUniversalIdentifier} not found in workspace ${workspaceId}`,
      );
    }

    // ApiKeyService.create does not check that the role may be bound to a key.
    if (!role.canBeAssignedToApiKeys) {
      throw new BadRequestException(
        `Role ${input.roleUniversalIdentifier} cannot be assigned to API keys`,
      );
    }

    const expiresAt = addDays(new Date(), input.expiresInDays);

    const apiKey = await this.apiKeyService.create({
      name: input.name,
      expiresAt,
      workspaceId,
      roleId: role.id,
    });

    const tokenResult = await this.apiKeyService.generateApiKeyToken(
      workspaceId,
      apiKey.id,
      expiresAt,
    );

    if (!isDefined(tokenResult)) {
      throw new InternalServerErrorException('API key token was not generated');
    }

    if (input.revokeOthersWithSameName === true) {
      const activeKeys =
        await this.apiKeyService.findActiveByWorkspaceId(workspaceId);

      for (const otherKey of activeKeys) {
        if (otherKey.id !== apiKey.id && otherKey.name === input.name) {
          await this.apiKeyService.revoke(otherKey.id, workspaceId);
        }
      }
    }

    this.logger.log(`create-api-key ${workspaceId}`);

    return {
      apiKeyId: apiKey.id,
      token: tokenResult.token,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async suspend(workspaceId: string): Promise<OrbivaWorkspaceActivationDto> {
    const { activationStatus } =
      await this.orbivaAdminWorkspaceQueryService.findOneOrThrow(workspaceId);

    if (activationStatus === WorkspaceActivationStatus.SUSPENDED) {
      return { workspaceId, activationStatus };
    }

    if (!SUSPENDABLE_STATUSES.includes(activationStatus)) {
      throw new ConflictException(
        `Workspace ${workspaceId} cannot be suspended while ${activationStatus}`,
      );
    }

    await this.workspaceService.suspendWorkspace(workspaceId);
    this.logger.log(`suspend-workspace ${workspaceId}`);

    return this.readActivationStatus(workspaceId);
  }

  async reactivate(workspaceId: string): Promise<OrbivaWorkspaceActivationDto> {
    const { activationStatus } =
      await this.orbivaAdminWorkspaceQueryService.findOneOrThrow(workspaceId);

    if (activationStatus === WorkspaceActivationStatus.ACTIVE) {
      return { workspaceId, activationStatus };
    }

    if (activationStatus !== WorkspaceActivationStatus.SUSPENDED) {
      throw new ConflictException(
        `Workspace ${workspaceId} cannot be reactivated while ${activationStatus}`,
      );
    }

    await this.workspaceService.reactivateWorkspace(workspaceId);
    this.logger.log(`reactivate-workspace ${workspaceId}`);

    return this.readActivationStatus(workspaceId);
  }

  private async readActivationStatus(
    workspaceId: string,
  ): Promise<OrbivaWorkspaceActivationDto> {
    const workspace =
      await this.orbivaAdminWorkspaceQueryService.findOneOrThrow(workspaceId);

    return { workspaceId, activationStatus: workspace.activationStatus };
  }
}
