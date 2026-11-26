import { BadRequestException, Injectable, Logger } from '@nestjs/common';

import { isEmail } from 'class-validator';

import { KeyValuePairType } from 'src/engine/core-modules/key-value-pair/key-value-pair.entity';
import { KeyValuePairService } from 'src/engine/core-modules/key-value-pair/key-value-pair.service';
import { isEmailSenderName } from 'src/engine/core-modules/orbiva/branding/utils/is-email-sender-name.util';
import { isHexColor } from 'src/engine/core-modules/orbiva/branding/utils/is-hex-color.util';

export type OrbivaWorkspaceBrand = {
  accentColor: string | null;
  emailSenderName: string | null;
  emailReplyTo: string | null;
};

const ORBIVA_BRANDING_KEY = 'orbiva.branding';

const EMPTY_BRAND: OrbivaWorkspaceBrand = {
  accentColor: null,
  emailSenderName: null,
  emailReplyTo: null,
};

// Returns the normalised brand, or null when any field is invalid.
const parseOrbivaWorkspaceBrand = (
  value: unknown,
): OrbivaWorkspaceBrand | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }

  const { accentColor, emailSenderName, emailReplyTo } = value as Record<
    string,
    unknown
  >;
  const trimmedSenderName =
    typeof emailSenderName === 'string' ? emailSenderName.trim() : null;

  const isValid =
    (accentColor === null || isHexColor(accentColor)) &&
    (emailSenderName === null || isEmailSenderName(trimmedSenderName)) &&
    (emailReplyTo === null ||
      (typeof emailReplyTo === 'string' &&
        emailReplyTo.length <= 254 &&
        isEmail(emailReplyTo)));

  if (!isValid) {
    return null;
  }

  return {
    accentColor: accentColor === null ? null : accentColor.toLowerCase(),
    emailSenderName: trimmedSenderName,
    emailReplyTo: emailReplyTo as string | null,
  };
};

// Per-workspace brand, one row in core.keyValuePair (workspace level, never exposed to the front).
@Injectable()
export class OrbivaWorkspaceBrandService {
  private readonly logger = new Logger(OrbivaWorkspaceBrandService.name);

  constructor(private readonly keyValuePairService: KeyValuePairService) {}

  async get(workspaceId: string): Promise<OrbivaWorkspaceBrand> {
    const [row] = await this.keyValuePairService.get({
      type: KeyValuePairType.USER_VARIABLE,
      userId: null,
      workspaceId,
      key: ORBIVA_BRANDING_KEY,
    });

    return parseOrbivaWorkspaceBrand(row?.value) ?? EMPTY_BRAND;
  }

  async set(
    workspaceId: string,
    brand: OrbivaWorkspaceBrand,
  ): Promise<OrbivaWorkspaceBrand> {
    const parsedBrand = parseOrbivaWorkspaceBrand(brand);

    if (parsedBrand === null) {
      throw new BadRequestException('Invalid workspace brand');
    }

    await this.keyValuePairService.set({
      type: KeyValuePairType.USER_VARIABLE,
      userId: null,
      workspaceId,
      key: ORBIVA_BRANDING_KEY,
      value: parsedBrand,
    });
    this.logger.log(`set-workspace-brand ${workspaceId}`);

    return parsedBrand;
  }
}
