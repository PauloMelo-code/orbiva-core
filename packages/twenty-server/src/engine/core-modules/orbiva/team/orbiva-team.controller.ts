import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';

import { Request, Response } from 'express';
import { isDefined } from 'twenty-shared/utils';

import { ORBIVA_TEAM_ACCESS_POLICY } from 'src/engine/core-modules/orbiva/team/orbiva-team-access-policy.constant';
import {
  type OrbivaTeamMemberView,
  type OrbivaTeamView,
} from 'src/engine/core-modules/orbiva/team/orbiva-team.policy';
import {
  type OrbivaTeamCaller,
  OrbivaTeamService,
} from 'src/engine/core-modules/orbiva/team/orbiva-team.service';
import { AccessPolicyGuard } from 'src/engine/guards/access-policy.guard';
import { JwtAuthGuard } from 'src/engine/guards/jwt-auth.guard';

const callerOf = (request: Request): OrbivaTeamCaller => ({
  workspaceId: request.workspace?.id as string,
  workspaceMemberId: request.workspaceMemberId ?? null,
  userWorkspaceId: request.userWorkspaceId ?? null,
});

// "Equipe" page of orbiva-base: the signed-in person's session or the app's token on their
// behalf (front components); no API key, no app without a user. No permission flag is required:
// the policy (only the Dono changes, only among the four client roles) is in the service.
@Controller('orbiva-team')
@UseGuards(JwtAuthGuard, AccessPolicyGuard(ORBIVA_TEAM_ACCESS_POLICY))
export class OrbivaTeamController {
  constructor(private readonly orbivaTeamService: OrbivaTeamService) {}

  @Post('list')
  @HttpCode(HttpStatus.OK)
  async list(@Req() request: Request): Promise<OrbivaTeamView> {
    return this.orbivaTeamService.list(callerOf(request));
  }

  // Refusals answer { error } with their status, never an exception body.
  @Post('set-role')
  @HttpCode(HttpStatus.OK)
  async setRole(
    @Req() request: Request,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ member: OrbivaTeamMemberView } | { error: string }> {
    const result = await this.orbivaTeamService.setRole(
      callerOf(request),
      isDefined(body) && typeof body === 'object' ? body : null,
    );

    if (!result.ok) {
      response.status(result.refusal.status);

      return { error: result.refusal.message };
    }

    return { member: result.value };
  }
}
