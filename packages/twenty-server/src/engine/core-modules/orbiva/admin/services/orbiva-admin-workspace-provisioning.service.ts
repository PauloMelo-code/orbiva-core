import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';

import { isNonEmptyString } from '@sniptt/guards';
import { randomBytes } from 'crypto';

import { AppPath } from 'twenty-shared/types';
import { getAppPath, isDefined } from 'twenty-shared/utils';
import { WorkspaceActivationStatus } from 'twenty-shared/workspace';
import { type DataSource, In, Not, type QueryRunner, Repository } from 'typeorm';
import { v4 } from 'uuid';

import { ApplicationService } from 'src/engine/core-modules/application/application.service';
import { ResetPasswordService } from 'src/engine/core-modules/auth/services/reset-password.service';
import { SubdomainManagerService } from 'src/engine/core-modules/domain/subdomain-manager/services/subdomain-manager.service';
import { WorkspaceDomainsService } from 'src/engine/core-modules/domain/workspace-domains/services/workspace-domains.service';
import { OnboardingService } from 'src/engine/core-modules/onboarding/onboarding.service';
import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';
import { type CreateOrbivaWorkspaceInput } from 'src/engine/core-modules/orbiva/admin/dtos/create-orbiva-workspace.input';
import { type OrbivaWorkspaceCreatedDto } from 'src/engine/core-modules/orbiva/admin/dtos/orbiva-workspace-created.dto';
import { buildOrbivaNewUser } from 'src/engine/core-modules/orbiva/admin/utils/build-orbiva-new-user.util';
import { getOrbivaDefaultUserLocale } from 'src/engine/core-modules/orbiva/admin/utils/get-orbiva-default-user-locale.util';
import { saveUserToleratingConcurrentCreation } from 'src/engine/core-modules/orbiva/admin/utils/save-user-tolerating-concurrent-creation.util';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { UserWorkspaceService } from 'src/engine/core-modules/user-workspace/user-workspace.service';
import { UserEntity } from 'src/engine/core-modules/user/user.entity';
import { fromUserEntityToFlat } from 'src/engine/core-modules/user/utils/from-user-entity-to-flat.util';
import { WorkspaceService } from 'src/engine/core-modules/workspace/services/workspace.service';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import {
  WorkspaceException,
  WorkspaceExceptionCode,
} from 'src/engine/core-modules/workspace/workspace.exception';
import { findFlatEntityByUniversalIdentifier } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-universal-identifier.util';
import { findFlatRoleTargetFromForeignKey } from 'src/engine/metadata-modules/flat-role-target/utils/find-flat-role-target-from-foreign-key.util';
import { RoleAssignmentWriteService } from 'src/engine/permissions/role-assignment/role-assignment-write.service';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { STANDARD_ROLE } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-role.constant';

export const PASSWORD_SETUP_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const ACTIVATION_PENDING_STATUSES: string[] = [
  WorkspaceActivationStatus.PENDING_CREATION,
  WorkspaceActivationStatus.ONGOING_CREATION,
];

// Mirrors SignInUpService.signUpOnNewWorkspace without its server-admin gate and
// without granting server-admin rights to the owner.
@Injectable()
// oxlint-disable-next-line twenty/inject-workspace-repository
export class OrbivaAdminWorkspaceProvisioningService {
  private readonly logger = new Logger(
    OrbivaAdminWorkspaceProvisioningService.name,
  );

  constructor(
    @InjectRepository(WorkspaceEntity)
    private readonly workspaceRepository: Repository<WorkspaceEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(UserWorkspaceEntity)
    private readonly userWorkspaceRepository: Repository<UserWorkspaceEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly applicationService: ApplicationService,
    private readonly userWorkspaceService: UserWorkspaceService,
    private readonly onboardingService: OnboardingService,
    private readonly workspaceService: WorkspaceService,
    private readonly subdomainManagerService: SubdomainManagerService,
    private readonly workspaceDomainsService: WorkspaceDomainsService,
    private readonly twentyConfigService: TwentyConfigService,
    private readonly workspaceCacheService: WorkspaceCacheService,
    private readonly roleAssignmentWriteService: RoleAssignmentWriteService,
    private readonly moduleRef: ModuleRef,
  ) {}

  async create(
    input: CreateOrbivaWorkspaceInput,
  ): Promise<OrbivaWorkspaceCreatedDto> {
    const ownerEmail = input.ownerEmail.trim().toLowerCase();
    const displayName = input.displayName.trim();

    if (displayName.length === 0) {
      throw new BadRequestException('displayName must not be blank');
    }

    const existingOwner = await this.userRepository.findOne({
      where: { email: ownerEmail },
    });

    if (
      isDefined(existingOwner) &&
      (existingOwner.canImpersonate || existingOwner.canAccessFullAdminPanel)
    ) {
      throw new ConflictException(
        'A server operator cannot be made the owner of a client workspace',
      );
    }

    // Comes from server config only, never from the request.
    const supportUserEmail = this.twentyConfigService
      .get('ORBIVA_SUPPORT_USER_EMAIL')
      ?.trim()
      .toLowerCase();
    const existingSupportUser =
      isNonEmptyString(supportUserEmail) && supportUserEmail !== ownerEmail
        ? await this.userRepository.findOne({
            where: { email: supportUserEmail },
          })
        : null;

    const { owner, workspace, isResumed, isOwnerCreated } =
      await this.resumeOrCreateWorkspace({
        input,
        ownerEmail,
        displayName,
        existingOwner,
        supportUserId: existingSupportUser?.id,
      });

    if (ACTIVATION_PENDING_STATUSES.includes(workspace.activationStatus)) {
      try {
        await this.workspaceService.activateWorkspace(
          fromUserEntityToFlat(owner),
          workspace,
        );
      } catch (error) {
        this.logger.error(
          `create-workspace ${workspace.id}: activation failed`,
          error instanceof Error ? error.stack : undefined,
        );
        throw new InternalServerErrorException(
          `Workspace ${workspace.id} was created but its activation failed; retry the same request to resume it`,
        );
      }
    }

    const supportUserId = await this.addSupportUserAsAdmin({
      workspace,
      owner,
      supportUserEmail,
      existingSupportUser,
    });

    // Existing users use the normal "forgot password" flow; a link here could hand over their account.
    const canIssuePasswordLink =
      isOwnerCreated ||
      (isResumed && (await this.isOnlyOwnerOfThisPendingWorkspace(owner)));

    const passwordSetupUrl = canIssuePasswordLink
      ? await this.buildPasswordSetupUrl(owner, workspace)
      : null;

    this.logger.log(`create-workspace ${workspace.id}`);

    return {
      workspaceId: workspace.id,
      subdomainUrl:
        this.workspaceDomainsService.getWorkspaceUrls(workspace).subdomainUrl,
      ownerUserId: owner.id,
      ownerCreated: isOwnerCreated,
      passwordSetupUrl,
      supportUserId,
    };
  }

  private async resumeOrCreateWorkspace({
    input,
    ownerEmail,
    displayName,
    existingOwner,
    supportUserId,
  }: {
    input: CreateOrbivaWorkspaceInput;
    ownerEmail: string;
    displayName: string;
    existingOwner: UserEntity | null;
    supportUserId: string | undefined;
  }): Promise<{
    owner: UserEntity;
    workspace: WorkspaceEntity;
    isResumed: boolean;
    isOwnerCreated: boolean;
  }> {
    const workspaceWithSubdomain = await this.workspaceRepository.findOne({
      where: { subdomain: input.subdomain },
      withDeleted: true,
    });

    if (isDefined(workspaceWithSubdomain)) {
      if (
        !isDefined(existingOwner) ||
        !(await this.isRetryBySameOwner(
          existingOwner,
          workspaceWithSubdomain,
          supportUserId,
        ))
      ) {
        throw new ConflictException(
          'Subdomain already taken (SUBDOMAIN_ALREADY_TAKEN)',
        );
      }

      return {
        owner: existingOwner,
        workspace: workspaceWithSubdomain,
        isResumed: ACTIVATION_PENDING_STATUSES.includes(
          workspaceWithSubdomain.activationStatus,
        ),
        isOwnerCreated: false,
      };
    }

    await this.validateSubdomainOrThrow(input.subdomain);

    const workspaceId = v4();
    const workspaceCustomApplicationId = v4();

    return this.dataSource.transaction(async (entityManager) => {
      const queryRunner = entityManager.queryRunner as QueryRunner;

      const { user: owner, isCreated: isOwnerCreated } = isDefined(
        existingOwner,
      )
        ? { user: existingOwner, isCreated: false }
        : await saveUserToleratingConcurrentCreation({
            save: () =>
              queryRunner.manager.save(
                UserEntity,
                this.userRepository.create(
                  buildOrbivaNewUser({
                    email: ownerEmail,
                    firstName: input.ownerFirstName?.trim() ?? '',
                    lastName: input.ownerLastName?.trim() ?? '',
                    locale:
                      input.locale ??
                      getOrbivaDefaultUserLocale(this.twentyConfigService),
                  }),
                ),
              ),
            findExisting: () =>
              queryRunner.manager.findOne(UserEntity, {
                where: { email: ownerEmail },
              }),
            queryRunner,
            refuseServerOperator: true,
          });

      const workspace = await queryRunner.manager.save(
        WorkspaceEntity,
        this.workspaceRepository.create({
          id: workspaceId,
          subdomain: input.subdomain,
          workspaceCustomApplicationId,
          displayName,
          inviteHash: v4(),
          activationStatus: WorkspaceActivationStatus.PENDING_CREATION,
        }),
      );

      const customApplication =
        await this.applicationService.createWorkspaceCustomApplication(
          { workspaceId, applicationId: workspaceCustomApplicationId },
          queryRunner,
        );

      await this.userWorkspaceService.create(
        {
          userId: owner.id,
          workspaceId,
          isExistingUser: !isOwnerCreated,
          applicationUniversalIdentifier: customApplication.universalIdentifier,
          locale: owner.locale,
        },
        queryRunner,
      );

      // The agency invites the team and connects mailboxes itself: no such onboarding steps.
      // The profile step only asks for a name the agency did not give.
      if (isOwnerCreated && !isNonEmptyString(owner.firstName)) {
        await this.onboardingService.setOnboardingCreateProfilePending(
          { userId: owner.id, workspaceId, value: true },
          queryRunner,
        );
      }

      return { owner, workspace, isResumed: false, isOwnerCreated };
    });
  }

  // A creation still pending is resumed by any of its members; a finished one is
  // only returned to an owner who is still its sole member besides the support user.
  private async isRetryBySameOwner(
    owner: UserEntity,
    workspace: WorkspaceEntity,
    supportUserId: string | undefined,
  ): Promise<boolean> {
    if (
      isDefined(workspace.deletedAt) ||
      !isDefined(
        await this.userWorkspaceService.checkUserWorkspaceExists(
          owner.id,
          workspace.id,
        ),
      )
    ) {
      return false;
    }

    if (ACTIVATION_PENDING_STATUSES.includes(workspace.activationStatus)) {
      return true;
    }

    const otherMemberCount = await this.userWorkspaceRepository.count({
      where: {
        workspaceId: workspace.id,
        userId: Not(In([owner.id, supportUserId].filter(isDefined))),
      },
    });

    return otherMemberCount === 0;
  }

  // The user left behind by a failed first attempt: no password and no other workspace.
  private async isOnlyOwnerOfThisPendingWorkspace(
    owner: UserEntity,
  ): Promise<boolean> {
    return (
      !isDefined(owner.passwordHash) &&
      !owner.canImpersonate &&
      !owner.canAccessFullAdminPanel &&
      (await this.userWorkspaceService.countUserWorkspaces(owner.id)) === 1
    );
  }

  // Idempotent: a retry completes a partial addition and never changes a role already set.
  private async addSupportUserAsAdmin({
    workspace,
    owner,
    supportUserEmail,
    existingSupportUser,
  }: {
    workspace: WorkspaceEntity;
    owner: UserEntity;
    supportUserEmail: string | undefined;
    existingSupportUser: UserEntity | null;
  }): Promise<string | null> {
    if (!isNonEmptyString(supportUserEmail)) {
      return null;
    }

    if (supportUserEmail === owner.email) {
      return owner.id;
    }

    try {
      const { user: supportUser, isCreated: isSupportUserCreated } =
        isDefined(existingSupportUser)
          ? { user: existingSupportUser, isCreated: false }
          : await saveUserToleratingConcurrentCreation({
              save: () =>
                this.userRepository.save(
                  this.userRepository.create(
                    buildOrbivaNewUser({
                      email: supportUserEmail,
                      firstName: '',
                      lastName: '',
                      locale: getOrbivaDefaultUserLocale(this.twentyConfigService),
                    }),
                  ),
                ),
              findExisting: () =>
                this.userRepository.findOne({
                  where: { email: supportUserEmail },
                }),
            });

      const userWorkspace =
        (await this.userWorkspaceService.checkUserWorkspaceExists(
          supportUser.id,
          workspace.id,
        )) ??
        (await this.userWorkspaceService.create({
          userId: supportUser.id,
          workspaceId: workspace.id,
          isExistingUser: !isSupportUserCreated,
          locale: supportUser.locale,
        }));

      await this.userWorkspaceService.createWorkspaceMember(
        workspace.id,
        supportUser,
      );
      await this.workspaceCacheService.invalidateAndRecompute(workspace.id, [
        'flatWorkspaceMemberMaps',
      ]);

      const { flatRoleMaps, flatRoleTargetMaps } =
        await this.workspaceCacheService.getOrRecompute(workspace.id, [
          'flatRoleMaps',
          'flatRoleTargetMaps',
        ]);

      const hasRole = isDefined(
        findFlatRoleTargetFromForeignKey({
          flatRoleTargetMaps,
          targetMetadataForeignKey: 'userWorkspaceId',
          targetId: userWorkspace.id,
        }),
      );

      if (!hasRole) {
        const adminRole = findFlatEntityByUniversalIdentifier({
          flatEntityMaps: flatRoleMaps,
          universalIdentifier: STANDARD_ROLE.admin.universalIdentifier,
        });

        if (!isDefined(adminRole)) {
          throw new Error('Standard Admin role not found');
        }

        await this.roleAssignmentWriteService.assignRoleToUserWorkspaces({
          workspaceId: workspace.id,
          userWorkspaceIds: [userWorkspace.id],
          roleId: adminRole.id,
        });
      }

      return supportUser.id;
    } catch (error) {
      this.logger.error(
        `create-workspace ${workspace.id}: support user addition failed`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException(
        `Workspace ${workspace.id} was created but the support user was not added; retry the same request to complete it`,
      );
    }
  }

  private async validateSubdomainOrThrow(subdomain: string): Promise<void> {
    try {
      await this.subdomainManagerService.validateSubdomainOrThrow(subdomain);
    } catch (error) {
      if (
        error instanceof WorkspaceException &&
        error.code === WorkspaceExceptionCode.SUBDOMAIN_NOT_VALID
      ) {
        throw new BadRequestException('Subdomain is not valid');
      }

      if (
        error instanceof WorkspaceException &&
        error.code === WorkspaceExceptionCode.SUBDOMAIN_ALREADY_TAKEN
      ) {
        throw new ConflictException(
          'Subdomain already taken (SUBDOMAIN_ALREADY_TAKEN)',
        );
      }

      throw error;
    }
  }

  private async buildPasswordSetupUrl(
    owner: UserEntity,
    workspace: WorkspaceEntity,
  ): Promise<string> {
    // Same token format as ResetPasswordService.generatePasswordResetToken, longer expiry.
    const passwordResetToken = randomBytes(32).toString('hex');

    await this.moduleRef
      .get(ResetPasswordService, { strict: false })
      .rotatePasswordResetToken({
        userId: owner.id,
        resetToken: {
          workspaceId: workspace.id,
          passwordResetToken,
          passwordResetTokenExpiresAt: new Date(
            Date.now() + PASSWORD_SETUP_LINK_TTL_MS,
          ),
        },
      });

    return this.workspaceDomainsService
      .buildWorkspaceURL({
        workspace,
        pathname: getAppPath(AppPath.ResetPassword, { passwordResetToken }),
      })
      .toString();
  }
}
