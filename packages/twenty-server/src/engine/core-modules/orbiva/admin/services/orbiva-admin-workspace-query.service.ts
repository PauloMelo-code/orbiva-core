import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { isDefined } from 'twenty-shared/utils';
import { Repository } from 'typeorm';

import { type OrbivaAdminWorkspaceDto } from 'src/engine/core-modules/orbiva/admin/dtos/orbiva-admin-workspace.dto';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';

@Injectable()
export class OrbivaAdminWorkspaceQueryService {
  private readonly logger = new Logger(OrbivaAdminWorkspaceQueryService.name);

  constructor(
    @InjectRepository(WorkspaceEntity)
    private readonly workspaceRepository: Repository<WorkspaceEntity>,
    @InjectRepository(UserWorkspaceEntity)
    private readonly userWorkspaceRepository: Repository<UserWorkspaceEntity>,
  ) {}

  async findAll(): Promise<OrbivaAdminWorkspaceDto[]> {
    this.logger.log('list-workspaces');

    const workspaces = await this.workspaceRepository.find({
      order: { createdAt: 'ASC' },
    });

    const memberCountRows: { workspaceId: string; memberCount: string }[] =
      await this.userWorkspaceRepository
        .createQueryBuilder('userWorkspace')
        .select('userWorkspace.workspaceId', 'workspaceId')
        .addSelect('COUNT(*)', 'memberCount')
        .groupBy('userWorkspace.workspaceId')
        .getRawMany();

    const memberCountByWorkspaceId = new Map(
      memberCountRows.map((row) => [row.workspaceId, Number(row.memberCount)]),
    );

    return workspaces.map((workspace) =>
      this.toDto(workspace, memberCountByWorkspaceId.get(workspace.id) ?? 0),
    );
  }

  async findOneOrThrow(id: string): Promise<WorkspaceEntity> {
    const workspace = await this.workspaceRepository.findOneBy({ id });

    if (!isDefined(workspace)) {
      throw new NotFoundException(`Workspace ${id} not found`);
    }

    return workspace;
  }

  async findOneDtoOrThrow(id: string): Promise<OrbivaAdminWorkspaceDto> {
    const workspace = await this.findOneOrThrow(id);
    const memberCount = await this.userWorkspaceRepository.count({
      where: { workspaceId: id },
    });

    return this.toDto(workspace, memberCount);
  }

  private toDto(
    workspace: WorkspaceEntity,
    memberCount: number,
  ): OrbivaAdminWorkspaceDto {
    return {
      id: workspace.id,
      displayName: workspace.displayName ?? null,
      subdomain: workspace.subdomain,
      customDomain: workspace.customDomain,
      isCustomDomainEnabled: workspace.isCustomDomainEnabled,
      isPublicInviteLinkEnabled: workspace.isPublicInviteLinkEnabled,
      activationStatus: workspace.activationStatus,
      memberCount,
      createdAt: workspace.createdAt.toISOString(),
    };
  }
}
