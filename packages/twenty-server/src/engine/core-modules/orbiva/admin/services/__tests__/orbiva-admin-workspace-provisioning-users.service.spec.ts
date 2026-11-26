import { BadRequestException, ValidationPipe } from '@nestjs/common';

import { QueryFailedError } from 'typeorm';

import { CreateOrbivaWorkspaceInput } from 'src/engine/core-modules/orbiva/admin/dtos/create-orbiva-workspace.input';
import { type OrbivaAdminWorkspaceProvisioningService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-provisioning.service';
import {
  INPUT,
  buildUser,
  setupProvisioningTest,
} from 'src/engine/core-modules/orbiva/admin/services/__tests__/orbiva-admin-workspace-provisioning.test-util';
import { UserEntity } from 'src/engine/core-modules/user/user.entity';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';

// Same pipe options as OrbivaAdminController.
const validateBody = (body: object) =>
  new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }).transform(
    body,
    { type: 'body', metatype: CreateOrbivaWorkspaceInput },
  );

const uniqueViolation = () =>
  new QueryFailedError(
    'INSERT INTO "core"."user"',
    [],
    Object.assign(new Error('duplicate key value violates unique constraint "UQ_USER_EMAIL"'), {
      code: '23505',
    }),
  );

describe('OrbivaAdminWorkspaceProvisioningService users', () => {
  const testContext = setupProvisioningTest();
  const {
    queryRunner,
    userRepository,
    userWorkspaceService,
    config,
    onboardingService,
    workspaceService,
    savedEntity,
  } = testContext;
  let service: OrbivaAdminWorkspaceProvisioningService;

  beforeEach(() => {
    service = testContext.getService();
  });

  const activatedUser = () => workspaceService.activateWorkspace.mock.calls[0][0];

  describe('locale', () => {
    it('creates a new owner in pt-BR by default, down to the workspace member', async () => {
      await service.create(INPUT);

      expect(savedEntity(UserEntity)).toMatchObject({ locale: 'pt-BR' });
      expect(userWorkspaceService.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'new-user-id', locale: 'pt-BR' }),
        queryRunner,
      );
      // activateWorkspace creates the workspace member from this user's locale.
      expect(activatedUser()).toMatchObject({ locale: 'pt-BR' });
    });

    it('uses ORBIVA_DEFAULT_USER_LOCALE, and pt-BR when it is not a supported locale', async () => {
      config.ORBIVA_DEFAULT_USER_LOCALE = 'fr-FR';
      await service.create(INPUT);
      expect(savedEntity(UserEntity)).toMatchObject({ locale: 'fr-FR' });

      queryRunner.manager.save.mockClear();
      config.ORBIVA_DEFAULT_USER_LOCALE = 'klingon';
      await service.create(INPUT);
      expect(savedEntity(UserEntity)).toMatchObject({ locale: 'pt-BR' });
    });

    it('lets an explicit valid locale win', async () => {
      config.ORBIVA_DEFAULT_USER_LOCALE = 'fr-FR';

      await service.create({ ...INPUT, locale: 'es-ES' });

      expect(savedEntity(UserEntity)).toMatchObject({ locale: 'es-ES' });
      expect(activatedUser()).toMatchObject({ locale: 'es-ES' });
    });

    it('answers 400 for an unsupported locale and accepts a supported one', async () => {
      await expect(
        validateBody({ ...INPUT, locale: 'pt-br' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        validateBody({ ...INPUT, locale: 'xx-XX' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(validateBody({ ...INPUT, locale: 'pt-BR' })).resolves.toMatchObject({
        locale: 'pt-BR',
      });
    });

    it('keeps the locale of a pre-existing owner', async () => {
      userRepository.findOne.mockResolvedValue(buildUser({ locale: 'en' }));

      await service.create({ ...INPUT, locale: 'pt-BR' });

      expect(savedEntity(UserEntity)).toBeUndefined();
      expect(userWorkspaceService.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'existing-user-id', locale: 'en' }),
        queryRunner,
      );
      expect(activatedUser()).toMatchObject({ locale: 'en' });
    });
  });

  describe('onboarding', () => {
    it('does not set the mailbox and team invite steps', async () => {
      await service.create(INPUT);

      expect(onboardingService.setOnboardingConnectAccountPending).not.toHaveBeenCalled();
      expect(onboardingService.setOnboardingInviteTeamPending).not.toHaveBeenCalled();
    });

    it('sets the profile step only for a new owner created without a first name', async () => {
      await service.create(INPUT);
      expect(onboardingService.setOnboardingCreateProfilePending).not.toHaveBeenCalled();

      const result = await service.create({ ...INPUT, ownerFirstName: ' ' });
      expect(onboardingService.setOnboardingCreateProfilePending).toHaveBeenCalledWith(
        { userId: 'new-user-id', workspaceId: result.workspaceId, value: true },
        queryRunner,
      );
    });

    it('does not set the profile step for a pre-existing owner', async () => {
      userRepository.findOne.mockResolvedValue(buildUser({ firstName: '' }));

      await service.create({ ...INPUT, ownerFirstName: undefined });

      expect(onboardingService.setOnboardingCreateProfilePending).not.toHaveBeenCalled();
    });
  });

  describe('concurrent creation of the same user', () => {
    it('re-reads the support user created by a concurrent request and continues', async () => {
      const supportUser = buildUser({ id: 'support-user-id', email: 'suporte@orbiva.test' });
      let isSupportUserCommitted = false;

      config.ORBIVA_SUPPORT_USER_EMAIL = 'suporte@orbiva.test';
      userRepository.findOne.mockImplementation(
        async ({ where: { email } }: { where: { email: string } }) =>
          email === supportUser.email && isSupportUserCommitted ? supportUser : null,
      );
      userRepository.save.mockImplementationOnce(async () => {
        isSupportUserCommitted = true;
        throw uniqueViolation();
      });

      const result = await service.create(INPUT);

      expect(result.supportUserId).toBe('support-user-id');
      expect(userWorkspaceService.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'support-user-id', isExistingUser: true }),
      );
    });

    it('re-reads an owner created by a concurrent request inside a savepoint and gives it no password link', async () => {
      queryRunner.manager.save.mockImplementationOnce(async () => {
        throw uniqueViolation();
      });
      queryRunner.manager.findOne.mockResolvedValue(
        buildUser({ id: 'concurrent-owner-id' }),
      );

      const result = await service.create(INPUT);

      expect(queryRunner.rollbackTransaction).toHaveBeenCalledTimes(1);
      expect(savedEntity(WorkspaceEntity)).toBeDefined();
      expect(result).toMatchObject({
        ownerUserId: 'concurrent-owner-id',
        ownerCreated: false,
        passwordSetupUrl: null,
      });
    });

    it('still propagates any other error', async () => {
      const error = new Error('connection lost');

      queryRunner.manager.save.mockImplementationOnce(async () => {
        throw error;
      });

      await expect(service.create(INPUT)).rejects.toBe(error);
      expect(queryRunner.manager.findOne).not.toHaveBeenCalled();
      expect(workspaceService.activateWorkspace).not.toHaveBeenCalled();
    });
  });
});
