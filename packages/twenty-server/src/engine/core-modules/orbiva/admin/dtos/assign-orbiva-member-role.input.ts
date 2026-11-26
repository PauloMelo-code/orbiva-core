import { IsUUID } from 'class-validator';

export class AssignOrbivaMemberRoleInput {
  @IsUUID()
  roleUniversalIdentifier: string;
}
