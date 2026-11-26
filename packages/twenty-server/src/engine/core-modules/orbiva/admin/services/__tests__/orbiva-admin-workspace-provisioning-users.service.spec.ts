import { BadRequestException, ValidationPipe } from '@nestjs/common';

import { CreateOrbivaWorkspaceInput } from 'src/engine/core-modules/orbiva/admin/dtos/create-orbiva-workspace.input';
import { type OrbivaAdminWorkspaceProvisioningService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-provisioning.service';
import {
  INPUT,
  buildUser,
  setupProvisioningTest,
} from 'src/engine/core-modules/orbiva/admin/services/__tests__/orbiva-admin-workspace-provisioning.test-util';
import { UserEntity } from 'src/engine/core-modules/user/user.entity';

// Same pipe options as OrbivaAdminController.
const validateBody = (body: object) =>
  new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }).transform(
    body,
    { type: 'body', metatype: CreateOrbivaWorkspaceInput },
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
});
