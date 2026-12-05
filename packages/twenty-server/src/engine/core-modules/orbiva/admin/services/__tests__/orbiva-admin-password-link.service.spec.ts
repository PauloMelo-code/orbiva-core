import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { ResetPasswordService } from 'src/engine/core-modules/auth/services/reset-password.service';
import { WorkspaceDomainsService } from 'src/engine/core-modules/domain/workspace-domains/services/workspace-domains.service';
import {
  OrbivaAdminPasswordLinkService,
  PASSWORD_SETUP_LINK_TTL_MS,
} from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-password-link.service';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { buildUser } from 'src/engine/core-modules/orbiva/admin/services/__tests__/orbiva-admin-workspace-provisioning.test-util';
import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { UserEntity } from 'src/engine/core-modules/user/user.entity';

const WORKSPACE_ID = '7f1c2b4e-1111-4a3b-9c2d-000000000001';
const USER_ID = 'existing-user-id';

describe('OrbivaAdminPasswordLinkService', () => {
  const workspace = { id: WORKSPACE_ID, subdomain: 'acme' };
  const orbivaAdminWorkspaceQueryService = { findOneOrThrow: jest.fn() };
  const userWorkspaceRepository = { exists: jest.fn() };
  const userRepository = { findOneBy: jest.fn() };
  const config: Record<string, string | undefined> = {};
  const twentyConfigService = { get: jest.fn((key: string) => config[key]) };
  const workspaceDomainsService = {
    buildWorkspaceURL: jest.fn(
      ({ pathname }: { pathname: string }) =>
        new URL(pathname, 'https://acme.orbiva.test'),
    ),
  };
  const resetPasswordService = { rotatePasswordResetToken: jest.fn() };
  let service: OrbivaAdminPasswordLinkService;

  beforeEach(async () => {
    jest.clearAllMocks();
    delete config.ORBIVA_SUPPORT_USER_EMAIL;
    orbivaAdminWorkspaceQueryService.findOneOrThrow.mockResolvedValue(
      workspace,
    );
    userWorkspaceRepository.exists.mockResolvedValue(true);
    userRepository.findOneBy.mockResolvedValue(buildUser());

    const testingModule = await Test.createTestingModule({
      providers: [
        OrbivaAdminPasswordLinkService,
        { provide: getRepositoryToken(UserEntity), useValue: userRepository },
        {
          provide: getRepositoryToken(UserWorkspaceEntity),
          useValue: userWorkspaceRepository,
        },
        {
          provide: OrbivaAdminWorkspaceQueryService,
          useValue: orbivaAdminWorkspaceQueryService,
        },
        { provide: WorkspaceDomainsService, useValue: workspaceDomainsService },
        { provide: TwentyConfigService, useValue: twentyConfigService },
        { provide: ResetPasswordService, useValue: resetPasswordService },
      ],
    }).compile();

    service = testingModule.get(OrbivaAdminPasswordLinkService);
  });

  it('issues a link valid for 7 days on the workspace domain for a member', async () => {
    jest.setSystemTime(new Date('2026-03-01T12:00:00.000Z'));

    const result = await service.issueForMember(WORKSPACE_ID, USER_ID);

    const [{ userId, resetToken }] =
      resetPasswordService.rotatePasswordResetToken.mock.calls[0];

    expect(userWorkspaceRepository.exists).toHaveBeenCalledWith({
      where: { workspaceId: WORKSPACE_ID, userId: USER_ID },
    });
    expect(userId).toBe(USER_ID);
    expect(resetToken.workspaceId).toBe(WORKSPACE_ID);
    expect(resetToken.passwordResetToken).toMatch(/^[0-9a-f]{64}$/);
    expect(resetToken.passwordResetTokenExpiresAt).toEqual(
      new Date(Date.parse('2026-03-01T12:00:00.000Z') + PASSWORD_SETUP_LINK_TTL_MS),
    );
    expect(result).toEqual({
      passwordSetupUrl: `https://acme.orbiva.test/reset-password/${resetToken.passwordResetToken}`,
    });
  });

  it('answers 404 for an unknown workspace', async () => {
    orbivaAdminWorkspaceQueryService.findOneOrThrow.mockRejectedValue(
      new NotFoundException(),
    );

    await expect(
      service.issueForMember(WORKSPACE_ID, USER_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(resetPasswordService.rotatePasswordResetToken).not.toHaveBeenCalled();
  });

  it('answers 404 for a user who is not a member of the workspace', async () => {
    userWorkspaceRepository.exists.mockResolvedValue(false);

    await expect(
      service.issueForMember(WORKSPACE_ID, USER_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(userRepository.findOneBy).not.toHaveBeenCalled();
    expect(resetPasswordService.rotatePasswordResetToken).not.toHaveBeenCalled();
  });

  it.each([{ canImpersonate: true }, { canAccessFullAdminPanel: true }])(
    'answers 409 for a server operator (%p)',
    async (privileges) => {
      userRepository.findOneBy.mockResolvedValue(buildUser(privileges));

      await expect(
        service.issueForMember(WORKSPACE_ID, USER_ID),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(
        resetPasswordService.rotatePasswordResetToken,
      ).not.toHaveBeenCalled();
    },
  );

  it('answers 409 for the agency support user', async () => {
    config.ORBIVA_SUPPORT_USER_EMAIL = ' Suporte@Orbiva.test ';
    userRepository.findOneBy.mockResolvedValue(
      buildUser({ email: 'suporte@orbiva.test' }),
    );

    await expect(
      service.issueForMember(WORKSPACE_ID, USER_ID),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(resetPasswordService.rotatePasswordResetToken).not.toHaveBeenCalled();
  });
});
