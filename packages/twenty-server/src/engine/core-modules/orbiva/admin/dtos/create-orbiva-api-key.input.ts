import { IsInt, IsString, IsUUID, Length, Max, Min } from 'class-validator';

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
}
