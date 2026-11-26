import { isDefined } from 'twenty-shared/utils';

import { type FlatApplication } from 'src/engine/core-modules/application/types/flat-application.type';
import { type FlatWorkspace } from 'src/engine/core-modules/workspace/types/flat-workspace.type';
import {
  LogicFunctionException,
  LogicFunctionExceptionCode,
} from 'src/engine/metadata-modules/logic-function/logic-function.exception';

// Mirrors the literal used by ApplicationService.createWorkspaceCustomApplication.
const WORKSPACE_CUSTOM_APPLICATION_SOURCE_PATH = 'workspace-custom';

// Orbiva runs logic functions unsandboxed (LOGIC_FUNCTION_TYPE=LOCAL) on a server shared by
// every client. Code authored inside a workspace (workflow Code steps, functions created
// through the API or the AI tool editor) belongs to that workspace's custom application and
// must never run. Only applications deployed by the operator may.
export const assertCodeIsNotTenantAuthored = ({
  flatApplication,
  workspace,
}: {
  flatApplication: Pick<FlatApplication, 'id' | 'sourcePath'>;
  workspace:
    | Pick<FlatWorkspace, 'workspaceCustomApplicationId'>
    | null
    | undefined;
}): void => {
  const isWorkspaceCustomApplication =
    flatApplication.sourcePath === WORKSPACE_CUSTOM_APPLICATION_SOURCE_PATH ||
    (isDefined(workspace) &&
      flatApplication.id === workspace.workspaceCustomApplicationId);

  if (isWorkspaceCustomApplication) {
    throw new LogicFunctionException(
      'Custom code execution is disabled on this server',
      LogicFunctionExceptionCode.LOGIC_FUNCTION_DISABLED,
    );
  }
};
