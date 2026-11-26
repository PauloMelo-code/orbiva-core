import { IsEmail, IsString, Matches, MaxLength, ValidateIf } from 'class-validator';

import { EMAIL_SENDER_NAME_PATTERN } from 'src/engine/core-modules/orbiva/branding/utils/is-email-sender-name.util';
import { HEX_COLOR_PATTERN } from 'src/engine/core-modules/orbiva/branding/utils/is-hex-color.util';

// Every field is required; null clears it.
export class SetOrbivaWorkspaceBrandInput {
  @ValidateIf((input: SetOrbivaWorkspaceBrandInput) => input.accentColor !== null)
  @IsString()
  @Matches(HEX_COLOR_PATTERN)
  accentColor: string | null;

  @ValidateIf(
    (input: SetOrbivaWorkspaceBrandInput) => input.emailSenderName !== null,
  )
  @IsString()
  @Matches(EMAIL_SENDER_NAME_PATTERN)
  emailSenderName: string | null;

  @ValidateIf(
    (input: SetOrbivaWorkspaceBrandInput) => input.emailReplyTo !== null,
  )
  @IsString()
  @MaxLength(254)
  @IsEmail()
  emailReplyTo: string | null;
}
