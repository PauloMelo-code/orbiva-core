import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';

import { randomBytes } from 'crypto';

import { AppPath } from 'twenty-shared/types';
import { getAppPath, isDefined } from 'twenty-shared/utils';
import { Repository } from 'typeorm';

import { ResetPasswordService } from 'src/engine/core-modules/auth/services/reset-password.service';
import { WorkspaceDomainsService } from 'src/engine/core-modules/domain/workspace-domains/services/workspace-domains.service';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { UserEntity } from 'src/engine/core-modules/user/user.entity';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';

export const PASSWORD_SETUP_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
// oxlint-disable-next-line twenty/inject-workspace-repository
export class OrbivaAdminPasswordLinkService {
  private readonly logger = new Logger(OrbivaAdminPasswordLinkService.name);

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(UserWorkspaceEntity)
    private readonly userWorkspaceRepository: Repository<UserWorkspaceEntity>,
    private readonly orbivaAdminWorkspaceQueryService: OrbivaAdminWorkspaceQueryService,
    private readonly workspaceDomainsService: WorkspaceDomainsService,
    private readonly twentyConfigService: TwentyConfigService,
    private readonly moduleRef: ModuleRef,
  ) {}

  // A new link for a member who lost theirs; never for an operator or the agency support user.
  async issueForMember(
    workspaceId: string,
    userId: string,
  ): Promise<{ passwordSetupUrl: string }> {
    const workspace =
      await this.orbivaAdminWorkspaceQueryService.findOneOrThrow(workspaceId);
    const isMember = await this.userWorkspaceRepository.exists({
      where: { workspaceId, userId },
    });
    const user = isMember
      ? await this.userRepository.findOneBy({ id: userId })
      : null;

    if (!isDefined(user)) {
      throw new NotFoundException(
        `User ${userId} is not a member of workspace ${workspaceId}`,
      );
    }

    const supportUserEmail = this.twentyConfigService
      .get('ORBIVA_SUPPORT_USER_EMAIL')
      ?.trim()
      .toLowerCase();

    if (
      user.canImpersonate ||
      user.canAccessFullAdminPanel ||
      user.email.toLowerCase() === supportUserEmail
    ) {
      throw new ConflictException(
        'A password link cannot be issued for a server operator or the support user',
      );
    }

    const passwordSetupUrl = await this.buildPasswordSetupUrl(user, workspace);

    this.logger.log(`issue-password-link ${workspaceId} ${userId}`);

    return { passwordSetupUrl };
  }

  // Rotating the token invalidates any link issued before.
  async buildPasswordSetupUrl(
    user: UserEntity,
    workspace: WorkspaceEntity,
  ): Promise<string> {
    // Same token format as ResetPasswordService.generatePasswordResetToken, longer expiry.
    const passwordResetToken = randomBytes(32).toString('hex');

    // Resolved through ModuleRef because AuthModule does not export ResetPasswordService.
    await this.moduleRef
      .get(ResetPasswordService, { strict: false })
      .rotatePasswordResetToken({
        userId: user.id,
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
