import { Test } from '@nestjs/testing';

import { WorkspaceActivationStatus } from 'twenty-shared/workspace';

import { CoreEntityCacheService } from 'src/engine/core-entity-cache/services/core-entity-cache.service';
import { ApplicationStopService } from 'src/engine/core-modules/application/application-stop/application-stop.service';
import { type FlatApplication } from 'src/engine/core-modules/application/types/flat-application.type';
import { LogicFunctionExecutionThrottleService } from 'src/engine/core-modules/logic-function/logic-function-execution-throttle/logic-function-execution-throttle.service';
import { LogicFunctionExecutorService } from 'src/engine/core-modules/logic-function/logic-function-executor/logic-function-executor.service';
import { LogicFunctionExceptionCode } from 'src/engine/metadata-modules/logic-function/logic-function.exception';

// Guards the wiring: the executor must call the Orbiva tenant-code check before anything is built or run.
describe('LogicFunctionExecutorService tenant code admission', () => {
  it('rejects code of the workspace custom application without building it or spending a throttle token', async () => {
    const consumeToken = jest.fn().mockResolvedValue(false);
    const testingModule = await Test.createTestingModule({
      providers: [
        LogicFunctionExecutorService,
        {
          provide: ApplicationStopService,
          useValue: { isApplicationStopped: jest.fn().mockResolvedValue(false) },
        },
        {
          provide: CoreEntityCacheService,
          useValue: {
            get: jest.fn().mockResolvedValue({
              activationStatus: WorkspaceActivationStatus.ACTIVE,
              deletedAt: undefined,
              workspaceCustomApplicationId: 'custom-application-id',
            }),
          },
        },
        {
          provide: LogicFunctionExecutionThrottleService,
          useValue: { consumeToken },
        },
      ],
    })
      .useMocker(() => ({}))
      .compile();

    const getBuiltHandlerPath = jest.fn();

    await expect(
      testingModule.get(LogicFunctionExecutorService).executeBuiltCode({
        workspaceId: 'workspace-id',
        flatApplication: {
          id: 'custom-application-id',
          workspaceId: 'workspace-id',
          universalIdentifier: 'custom-application-id',
          sourcePath: 'workspace-custom',
        } as FlatApplication,
        getBuiltHandlerPath,
        payload: {},
      }),
    ).rejects.toMatchObject({
      code: LogicFunctionExceptionCode.LOGIC_FUNCTION_DISABLED,
    });

    expect(getBuiltHandlerPath).not.toHaveBeenCalled();
    expect(consumeToken).not.toHaveBeenCalled();
  });
});
