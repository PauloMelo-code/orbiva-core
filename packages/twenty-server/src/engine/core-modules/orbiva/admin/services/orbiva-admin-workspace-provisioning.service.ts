import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';

import { randomBytes } from 'crypto';

import { AppPath } from 'twenty-shared/types';
import { getAppPath, isDefined } from 'twenty-shared/utils';
import { WorkspaceActivationStatus } from 'twenty-shared/workspace';
import { type DataSource, type QueryRunner, Repository } from 'typeorm';
import { v4 } from 'uuid';

import { ApplicationService } from 'src/engine/core-modules/application/application.service';
import { ResetPasswordService } from 'src/engine/core-modules/auth/services/reset-password.service';
import { SubdomainManagerService } from 'src/engine/core-modules/domain/subdomain-manager/services/subdomain-manager.service';
import { WorkspaceDomainsService } from 'src/engine/core-modules/domain/workspace-domains/services/workspace-domains.service';
import { OnboardingService } from 'src/engine/core-modules/onboarding/onboarding.service';
import { type CreateOrbivaWorkspaceInput } from 'src/engine/core-modules/orbiva/admin/dtos/create-orbiva-workspace.input';
import { type OrbivaWorkspaceCreatedDto } from 'src/engine/core-modules/orbiva/admin/dtos/orbiva-workspace-created.dto';
import { UserWorkspaceService } from 'src/engine/core-modules/user-workspace/user-workspace.service';
import { UserEntity } from 'src/engine/core-modules/user/user.entity';
import { fromUserEntityToFlat } from 'src/engine/core-modules/user/utils/from-user-entity-to-flat.util';
import { WorkspaceService } from 'src/engine/core-modules/workspace/services/workspace.service';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import {
  WorkspaceException,
  WorkspaceExceptionCode,
} from 'src/engine/core-modules/workspace/workspace.exception';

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
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly applicationService: ApplicationService,
    private readonly userWorkspaceService: UserWorkspaceService,
    private readonly onboardingService: OnboardingService,
    private readonly workspaceService: WorkspaceService,
    private readonly subdomainManagerService: SubdomainManagerService,
    private readonly workspaceDomainsService: WorkspaceDomainsService,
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

    const { owner, workspace } = await this.resumeOrCreateWorkspace({
      input,
      ownerEmail,
      displayName,
      existingOwner,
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

    const passwordSetupUrl = await this.buildPasswordSetupUrl(
      owner,
      workspace,
    );

    this.logger.log(`create-workspace ${workspace.id}`);

    return {
      workspaceId: workspace.id,
      subdomainUrl:
        this.workspaceDomainsService.getWorkspaceUrls(workspace).subdomainUrl,
      ownerUserId: owner.id,
      ownerCreated: !isDefined(existingOwner),
      passwordSetupUrl,
    };
  }

  private async resumeOrCreateWorkspace({
    input,
    ownerEmail,
    displayName,
    existingOwner,
  }: {
    input: CreateOrbivaWorkspaceInput;
    ownerEmail: string;
    displayName: string;
    existingOwner: UserEntity | null;
  }): Promise<{ owner: UserEntity; workspace: WorkspaceEntity }> {
    const workspaceWithSubdomain = await this.workspaceRepository.findOne({
      where: { subdomain: input.subdomain },
      withDeleted: true,
    });

    if (isDefined(workspaceWithSubdomain)) {
      // A retry by the same owner resumes (or returns) its workspace instead of failing.
      const isRetryBySameOwner =
        isDefined(existingOwner) &&
        !isDefined(workspaceWithSubdomain.deletedAt) &&
        isDefined(
          await this.userWorkspaceService.checkUserWorkspaceExists(
            existingOwner.id,
            workspaceWithSubdomain.id,
          ),
        );

      if (!isRetryBySameOwner) {
        throw new ConflictException(
          'Subdomain already taken (SUBDOMAIN_ALREADY_TAKEN)',
        );
      }

      return { owner: existingOwner, workspace: workspaceWithSubdomain };
    }

    await this.validateSubdomainOrThrow(input.subdomain);

    const workspaceId = v4();
    const workspaceCustomApplicationId = v4();

    return this.dataSource.transaction(async (entityManager) => {
      const queryRunner = entityManager.queryRunner as QueryRunner;

      const owner =
        existingOwner ??
        (await queryRunner.manager.save(
          UserEntity,
          this.userRepository.create({
            email: ownerEmail,
            firstName: input.ownerFirstName?.trim() ?? '',
            lastName: input.ownerLastName?.trim() ?? '',
            isEmailVerified: true,
            canImpersonate: false,
            canAccessFullAdminPanel: false,
          }),
        ));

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
          isExistingUser: isDefined(existingOwner),
          applicationUniversalIdentifier: customApplication.universalIdentifier,
          locale: owner.locale,
        },
        queryRunner,
      );

      await this.onboardingService.setOnboardingConnectAccountPending(
        { userId: owner.id, workspaceId, value: true },
        queryRunner,
      );
      await this.onboardingService.setOnboardingCreateProfilePending(
        { userId: owner.id, workspaceId, value: true },
        queryRunner,
      );
      await this.onboardingService.setOnboardingInviteTeamPending(
        { workspaceId, value: true },
        queryRunner,
      );

      return { owner, workspace };
    });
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
  ): Promise<string | null> {
    if (isDefined(owner.passwordHash)) {
      return null;
    }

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
