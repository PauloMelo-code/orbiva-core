import { IsString, Length } from 'class-validator';

export class UpdateOrbivaWorkspaceInput {
  @IsString()
  @Length(1, 80)
  displayName: string;
}
