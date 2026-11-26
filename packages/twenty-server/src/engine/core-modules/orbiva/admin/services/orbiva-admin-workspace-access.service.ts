import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';

import { addDays } from 'date-fns';
import { isDefined } from 'twenty-shared/utils';
import { WorkspaceActivationStatus } from 'twenty-shared/workspace';

import { ApiKeyRoleService } from 'src/engine/core-modules/api-key/services/api-key-role.service';
import { ApiKeyService } from 'src/engine/core-modules/api-key/services/api-key.service';
import { type CreateOrbivaApiKeyInput } from 'src/engine/core-modules/orbiva/admin/dtos/create-orbiva-api-key.input';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { WorkspaceService } from 'src/engine/core-modules/workspace/services/workspace.service';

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
    private readonly apiKeyRoleService: ApiKeyRoleService,
  ) {}

  async createApiKey(
    workspaceId: string,
    input: CreateOrbivaApiKeyInput,
  ): Promise<OrbivaApiKeyCreatedDto> {
    await this.orbivaAdminWorkspaceQueryService.findOneOrThrow(workspaceId);

    // ApiKeyService.create does not check that the role may be bound to a key.
    const assignableRoles =
      await this.apiKeyRoleService.getApiKeyAssignableRoles(workspaceId);
    const role = assignableRoles.find(
      (assignableRole) =>
        assignableRole.label === input.roleLabel &&
        assignableRole.canBeAssignedToApiKeys,
    );

    if (!isDefined(role)) {
      throw new BadRequestException(
        `Role "${input.roleLabel}" does not exist or cannot be assigned to API keys`,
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
