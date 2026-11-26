import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';
import { APP_LOCALES, type AppLocale } from 'twenty-shared/translations';

// Subdomain format is checked by the service with the same validator as sign-up.
export class CreateOrbivaWorkspaceInput {
  @IsString()
  @Length(1, 80)
  displayName: string;

  @IsString()
  @Length(1, 63)
  subdomain: string;

  @IsEmail()
  ownerEmail: string;

  @IsOptional()
  @IsString()
  @Length(0, 80)
  ownerFirstName?: string;

  @IsOptional()
  @IsString()
  @Length(0, 80)
  ownerLastName?: string;

  // Only for an owner this request creates; defaults to ORBIVA_DEFAULT_USER_LOCALE.
  @IsOptional()
  @IsIn(Object.keys(APP_LOCALES))
  locale?: AppLocale;
}
