import { assertCodeIsNotTenantAuthored } from 'src/engine/core-modules/orbiva/utils/assert-code-is-not-tenant-authored.util';
import { LogicFunctionExceptionCode } from 'src/engine/metadata-modules/logic-function/logic-function.exception';

const WORKSPACE = { workspaceCustomApplicationId: 'custom-application-id' };

describe('assertCodeIsNotTenantAuthored', () => {
  it('refuses the workspace custom application matched by id', () => {
    expect(() =>
      assertCodeIsNotTenantAuthored({
        flatApplication: { id: 'custom-application-id', sourcePath: 'renamed' },
        workspace: WORKSPACE,
      }),
    ).toThrow(
      expect.objectContaining({
        code: LogicFunctionExceptionCode.LOGIC_FUNCTION_DISABLED,
      }),
    );
  });

  it.each([null, undefined])(
    'refuses the workspace custom application by source path when the workspace is %s',
    (workspace) => {
      expect(() =>
        assertCodeIsNotTenantAuthored({
          flatApplication: {
            id: 'custom-application-id',
            sourcePath: 'workspace-custom',
          },
          workspace,
        }),
      ).toThrow(
        expect.objectContaining({
          code: LogicFunctionExceptionCode.LOGIC_FUNCTION_DISABLED,
        }),
      );
    },
  );

  it('allows an application deployed by the operator', () => {
    expect(() =>
      assertCodeIsNotTenantAuthored({
        flatApplication: {
          id: 'operator-application-id',
          sourcePath: 'applications/niche-otica',
        },
        workspace: WORKSPACE,
      }),
    ).not.toThrow();
  });
});
