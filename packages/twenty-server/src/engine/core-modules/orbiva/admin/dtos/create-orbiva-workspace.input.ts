import { IsEmail, IsOptional, IsString, Length } from 'class-validator';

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
}
