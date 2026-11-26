import { IsInt, IsString, Length, Max, Min } from 'class-validator';

export class CreateOrbivaApiKeyInput {
  @IsString()
  @Length(1, 60)
  name: string;

  @IsString()
  @Length(1, 100)
  roleLabel: string;

  @IsInt()
  @Min(1)
  @Max(3650)
  expiresInDays: number;
}
