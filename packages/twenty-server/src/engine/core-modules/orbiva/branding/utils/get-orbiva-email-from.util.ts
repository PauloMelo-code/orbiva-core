import { Logger } from '@nestjs/common';

import { type OrbivaWorkspaceBrand } from 'src/engine/core-modules/orbiva/branding/orbiva-workspace-brand.service';
import { buildOrbivaEmailFrom } from 'src/engine/core-modules/orbiva/branding/utils/build-orbiva-email-from.util';
import { type TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';

type WorkspaceBrandReader = {
  get(workspaceId: string): Promise<OrbivaWorkspaceBrand>;
};

const logger = new Logger('OrbivaWorkspaceEmailFrom');

// ponytail: module-level reader, set once by OrbivaBrandingModule, so the upstream mail senders need
// no new constructor dependency (their specs build them without it and get the instance default).
let workspaceBrandReader: WorkspaceBrandReader | undefined;

export const registerOrbivaWorkspaceBrandReader = (
  reader: WorkspaceBrandReader,
): void => {
  workspaceBrandReader = reader;
};

const getWorkspaceBrandOrNull = async (
  workspaceId: string | null | undefined,
): Promise<OrbivaWorkspaceBrand | null> => {
  if (!workspaceId || workspaceBrandReader === undefined) {
    return null;
  }

  try {
    return await workspaceBrandReader.get(workspaceId);
  } catch (error) {
    logger.error(`Unable to load the brand of workspace ${workspaceId}`, error);

    return null;
  }
};

export const getOrbivaEmailFrom = async (
  twentyConfigService: Pick<TwentyConfigService, 'get'>,
  {
    workspaceId,
    personName,
  }: { workspaceId?: string | null; personName?: string | null },
): Promise<{ from: string; replyTo?: string }> => {
  const brand = await getWorkspaceBrandOrNull(workspaceId);

  return buildOrbivaEmailFrom({
    defaultName: twentyConfigService.get('EMAIL_FROM_NAME'),
    defaultAddress: twentyConfigService.get('EMAIL_FROM_ADDRESS'),
    senderName: brand?.emailSenderName,
    replyTo: brand?.emailReplyTo,
    personName,
  });
};
