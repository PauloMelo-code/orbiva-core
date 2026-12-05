import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

export class CreateOrbivaApiKeyInput {
  @IsString()
  @Length(1, 60)
  name: string;

  @IsUUID()
  roleUniversalIdentifier: string;

  @IsInt()
  @Min(1)
  @Max(3650)
  expiresInDays: number;

  // The caller may lose the token between this call and saving it. On the
  // retry, earlier keys with this name must stop working.
  @IsOptional()
  @IsBoolean()
  revokeOthersWithSameName?: boolean;
}
