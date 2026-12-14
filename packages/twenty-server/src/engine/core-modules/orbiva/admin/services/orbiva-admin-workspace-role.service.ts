import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { TWENTY_STANDARD_APPLICATION_UNIVERSAL_IDENTIFIER } from 'twenty-shared/application';
import { isDefined } from 'twenty-shared/utils';
import { Repository } from 'typeorm';

import { CoreEntityCacheService } from 'src/engine/core-entity-cache/services/core-entity-cache.service';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { findFlatEntityByUniversalIdentifier } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-universal-identifier.util';
import { findFlatRoleTargetFromForeignKey } from 'src/engine/metadata-modules/flat-role-target/utils/find-flat-role-target-from-foreign-key.util';
import { RoleAssignmentWriteService } from 'src/engine/permissions/role-assignment/role-assignment-write.service';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { STANDARD_ROLE } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-role.constant';

export type OrbivaWorkspaceRoleDto = {
  universalIdentifier: string;
  label: string;
  isAppRole: boolean;
  canBeAssignedToUsers: boolean;
};

export type OrbivaDefaultRoleSetDto = {
  workspaceId: string;
  roleUniversalIdentifier: string;
  roleLabel: string;
};

export type OrbivaMemberRoleAssignedDto = {
  workspaceId: string;
  userId: string;
  roleUniversalIdentifier: string;
  roleLabel: string;
};

@Injectable()
export class OrbivaAdminWorkspaceRoleService {
  private readonly logger = new Logger(OrbivaAdminWorkspaceRoleService.name);

  constructor(
    private readonly orbivaAdminWorkspaceQueryService: OrbivaAdminWorkspaceQueryService,
    private readonly workspaceCacheService: WorkspaceCacheService,
    private readonly roleAssignmentWriteService: RoleAssignmentWriteService,
    @InjectRepository(WorkspaceEntity)
    private readonly workspaceRepository: Repository<WorkspaceEntity>,
    private readonly coreEntityCacheService: CoreEntityCacheService,
  ) {}

  // The role of a member who joins without one (an invitation sent from Settings > Members):
  // the same workspace setting the core edits with the ROLES permission, which client roles
  // never hold. Repeating the call with the same role changes nothing.
  async setDefaultRole(
    workspaceId: string,
    roleUniversalIdentifier: string,
  ): Promise<OrbivaDefaultRoleSetDto> {
    await this.orbivaAdminWorkspaceQueryService.findOneOrThrow(workspaceId);

    const { flatRoleMaps } = await this.workspaceCacheService.getOrRecompute(
      workspaceId,
      ['flatRoleMaps'],
    );
    const role = findFlatEntityByUniversalIdentifier({
      flatEntityMaps: flatRoleMaps,
      universalIdentifier: roleUniversalIdentifier,
    });

    if (!isDefined(role)) {
      throw new NotFoundException(
        `Role ${roleUniversalIdentifier} not found in workspace ${workspaceId}`,
      );
    }

    if (!role.canBeAssignedToUsers) {
      throw new BadRequestException(
        `Role ${roleUniversalIdentifier} cannot be assigned to users`,
      );
    }

    // The core's own check for this setting (entitlements included).
    await this.roleAssignmentWriteService.assertRoleAssignableToUsersOrThrow({
      roleId: role.id,
      workspaceId,
    });
    await this.workspaceRepository.update(workspaceId, {
      defaultRoleId: role.id,
    });
    await this.coreEntityCacheService.invalidate('workspaceEntity', workspaceId);
    this.logger.log(`set-default-role ${workspaceId}`);

    return { workspaceId, roleUniversalIdentifier, roleLabel: role.label };
  }

  async listRoles(workspaceId: string): Promise<OrbivaWorkspaceRoleDto[]> {
    const workspace =
      await this.orbivaAdminWorkspaceQueryService.findOneOrThrow(workspaceId);
    const { flatRoleMaps } = await this.workspaceCacheService.getOrRecompute(
      workspaceId,
      ['flatRoleMaps'],
    );

    return Object.values(flatRoleMaps.byUniversalIdentifier)
      .filter(isDefined)
      .map((flatRole) => ({
        universalIdentifier: flatRole.universalIdentifier,
        label: flatRole.label,
        // Neither a standard role nor one created in the workspace settings.
        isAppRole:
          flatRole.applicationUniversalIdentifier !==
            TWENTY_STANDARD_APPLICATION_UNIVERSAL_IDENTIFIER &&
          flatRole.applicationId !== workspace.workspaceCustomApplicationId,
        canBeAssignedToUsers: flatRole.canBeAssignedToUsers,
      }))
      .sort((roleA, roleB) => roleA.label.localeCompare(roleB.label));
  }

  async assignRole(
    workspaceId: string,
    userId: string,
    roleUniversalIdentifier: string,
  ): Promise<OrbivaMemberRoleAssignedDto> {
    await this.orbivaAdminWorkspaceQueryService.findOneOrThrow(workspaceId);

    const { flatRoleMaps, flatRoleTargetMaps, flatWorkspaceMemberMaps } =
      await this.workspaceCacheService.getOrRecompute(workspaceId, [
        'flatRoleMaps',
        'flatRoleTargetMaps',
        'flatWorkspaceMemberMaps',
      ]);

    const workspaceMemberId = flatWorkspaceMemberMaps.idByUserId[userId];
    const userWorkspaceId =
      flatWorkspaceMemberMaps.userWorkspaceIdByUserId[userId];

    if (!isDefined(workspaceMemberId) || !isDefined(userWorkspaceId)) {
      throw new NotFoundException(
        `User ${userId} is not a member of workspace ${workspaceId}`,
      );
    }

    // Looked up in this workspace's roles only, so another workspace's role never matches.
    const role = findFlatEntityByUniversalIdentifier({
      flatEntityMaps: flatRoleMaps,
      universalIdentifier: roleUniversalIdentifier,
    });

    if (!isDefined(role)) {
      throw new NotFoundException(
        `Role ${roleUniversalIdentifier} not found in workspace ${workspaceId}`,
      );
    }

    if (!role.canBeAssignedToUsers) {
      throw new BadRequestException(
        `Role ${roleUniversalIdentifier} cannot be assigned to users`,
      );
    }

    const adminRole = findFlatEntityByUniversalIdentifier({
      flatEntityMaps: flatRoleMaps,
      universalIdentifier: STANDARD_ROLE.admin.universalIdentifier,
    });
    const currentRoleId = findFlatRoleTargetFromForeignKey({
      flatRoleTargetMaps,
      targetMetadataForeignKey: 'userWorkspaceId',
      targetId: userWorkspaceId,
    })?.roleId;

    if (
      isDefined(adminRole) &&
      currentRoleId === adminRole.id &&
      role.id !== adminRole.id
    ) {
      const adminMemberCount = Object.values(
        flatRoleTargetMaps.byUniversalIdentifier,
      ).filter(
        (roleTarget) =>
          isDefined(roleTarget) &&
          roleTarget.roleId === adminRole.id &&
          isDefined(roleTarget.userWorkspaceId) &&
          !roleTarget.isSystemSideEffect,
      ).length;

      if (adminMemberCount <= 1) {
        throw new ConflictException(
          `User ${userId} is the last Admin of workspace ${workspaceId}`,
        );
      }
    }

    await this.roleAssignmentWriteService.assignRoleToWorkspaceMember({
      workspaceId,
      workspaceMemberId,
      roleId: role.id,
    });
    this.logger.log(`assign-member-role ${workspaceId} ${userId}`);

    return {
      workspaceId,
      userId,
      roleUniversalIdentifier,
      roleLabel: role.label,
    };
  }
}
