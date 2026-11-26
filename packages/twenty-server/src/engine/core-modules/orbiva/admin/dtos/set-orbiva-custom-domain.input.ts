import { IsFQDN, IsString, ValidateIf } from 'class-validator';

export class SetOrbivaCustomDomainInput {
  // A bare hostname: IsFQDN refuses schemes, ports and paths. null clears the domain.
  @ValidateIf(
    (input: SetOrbivaCustomDomainInput) => input.customDomain !== null,
  )
  @IsString()
  @IsFQDN()
  customDomain: string | null;
}
