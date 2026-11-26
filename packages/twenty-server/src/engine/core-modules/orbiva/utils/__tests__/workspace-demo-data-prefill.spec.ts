import { Test } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';

import { WorkspaceActivationStatus } from 'twenty-shared/workspace';

import { CoreEntityCacheService } from 'src/engine/core-entity-cache/services/core-entity-cache.service';
import { PreInstalledAppsService } from 'src/engine/core-modules/application/pre-installed-apps/pre-installed-apps.service';
import { BillingService } from 'src/engine/core-modules/billing/services/billing.service';
import { ConfigVariables } from 'src/engine/core-modules/twenty-config/config-variables';
import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';
import { UpgradeMigrationService } from 'src/engine/core-modules/upgrade/services/upgrade-migration.service';
import { UpgradeSequenceReaderService } from 'src/engine/core-modules/upgrade/services/upgrade-sequence-reader.service';
import { WorkspaceService } from 'src/engine/core-modules/workspace/services/workspace.service';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';

const WORKSPACE_ID = '7f1c2b4e-1111-4a3b-9c2d-000000000001';

type ConfigOverrides = Partial<Record<keyof ConfigVariables, unknown>>;

// Drives the real activateWorkspace; only the demo data writer itself is stubbed.
const activateWithConfig = async (overrides: ConfigOverrides) => {
  const defaults = new ConfigVariables();
  const queryRunner = {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager: { update: jest.fn() },
  };
  const preInstalledAppsService = { enqueueInstallOnWorkspace: jest.fn() };

  const testingModule = await Test.createTestingModule({
    providers: [
      WorkspaceService,
      {
        provide: getRepositoryToken(WorkspaceEntity),
        useValue: {
          update: jest.fn().mockResolvedValue({ affected: 1 }),
          findOneBy: jest.fn().mockResolvedValue({ id: WORKSPACE_ID }),
        },
      },
      {
        provide: getDataSourceToken(),
        useValue: { createQueryRunner: () => queryRunner },
      },
      {
        provide: TwentyConfigService,
        useValue: {
          get: (key: keyof ConfigVariables) =>
            key in overrides ? overrides[key] : defaults[key],
        },
      },
      {
        provide: BillingService,
        useValue: { hasWorkspaceAnySubscription: async () => true },
      },
      {
        provide: UpgradeMigrationService,
        useValue: {
          getLastAttemptedInstanceCommandOrThrow: jest.fn(),
          markAsWorkspaceInitial: jest.fn(),
        },
      },
      {
        provide: UpgradeSequenceReaderService,
        useValue: {
          getInitialCursorForNewWorkspace: () => ({
            name: 'initial',
            status: 'completed',
          }),
        },
      },
      { provide: PreInstalledAppsService, useValue: preInstalledAppsService },
      { provide: CoreEntityCacheService, useValue: { invalidate: jest.fn() } },
    ],
  })
    .useMocker(
      () =>
        new Proxy(
          {},
          { get: (target, property) => (property === 'then' ? undefined : jest.fn()) },
        ),
    )
    .compile();

  const workspaceService = testingModule.get(WorkspaceService);
  const prefillCreatedWorkspaceRecords = jest
    .spyOn(
      workspaceService as unknown as {
        prefillCreatedWorkspaceRecords: () => Promise<void>;
      },
      'prefillCreatedWorkspaceRecords',
    )
    .mockResolvedValue(undefined);

  await workspaceService.activateWorkspace(
    { id: 'user-id' } as Parameters<WorkspaceService['activateWorkspace']>[0],
    { id: WORKSPACE_ID } as WorkspaceEntity,
  );

  return { prefillCreatedWorkspaceRecords, queryRunner, preInstalledAppsService };
};

describe('WorkspaceService demo data prefill', () => {
  it('prefills demo records when the variable is unset or true', async () => {
    expect(new ConfigVariables().IS_WORKSPACE_DEMO_DATA_PREFILL_ENABLED).toBe(
      true,
    );

    for (const overrides of [
      {},
      { IS_WORKSPACE_DEMO_DATA_PREFILL_ENABLED: true },
    ]) {
      const { prefillCreatedWorkspaceRecords } =
        await activateWithConfig(overrides);

      expect(prefillCreatedWorkspaceRecords).toHaveBeenCalledWith({
        workspaceId: WORKSPACE_ID,
        schemaName: expect.any(String),
      });
    }
  });

  it('does not prefill demo records when IS_WORKSPACE_DEMO_DATA_PREFILL_ENABLED is false', async () => {
    const { prefillCreatedWorkspaceRecords } = await activateWithConfig({
      IS_WORKSPACE_DEMO_DATA_PREFILL_ENABLED: false,
    });

    expect(prefillCreatedWorkspaceRecords).not.toHaveBeenCalled();
  });

  it('still runs the rest of the activation when prefill is disabled', async () => {
    const { queryRunner, preInstalledAppsService } = await activateWithConfig({
      IS_WORKSPACE_DEMO_DATA_PREFILL_ENABLED: false,
    });

    expect(queryRunner.manager.update).toHaveBeenCalledWith(
      WorkspaceEntity,
      WORKSPACE_ID,
      { activationStatus: WorkspaceActivationStatus.ACTIVE },
    );
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(preInstalledAppsService.enqueueInstallOnWorkspace).toHaveBeenCalledWith(
      WORKSPACE_ID,
    );
  });
});
