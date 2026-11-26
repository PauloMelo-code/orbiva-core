import {
  Body,
  Controller,
  Get,
  Post,
  UseFilters,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';

import { RestApiExceptionFilter } from 'src/engine/api/rest/rest-api-exception.filter';
import { CreateOrbivaWorkspaceInput } from 'src/engine/core-modules/orbiva/admin/dtos/create-orbiva-workspace.input';
import { type OrbivaAdminWorkspaceDto } from 'src/engine/core-modules/orbiva/admin/dtos/orbiva-admin-workspace.dto';
import { type OrbivaWorkspaceCreatedDto } from 'src/engine/core-modules/orbiva/admin/dtos/orbiva-workspace-created.dto';
import { OrbivaAdminSecretGuard } from 'src/engine/core-modules/orbiva/admin/guards/orbiva-admin-secret.guard';
import { OrbivaAdminWorkspaceProvisioningService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-provisioning.service';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { NoPermissionGuard } from 'src/engine/guards/no-permission.guard';
import { PublicEndpointGuard } from 'src/engine/guards/public-endpoint.guard';

// Server-to-server API for the agency panel; no user session, only the shared secret.
@Controller('orbiva-admin')
@UseGuards(PublicEndpointGuard, OrbivaAdminSecretGuard, NoPermissionGuard)
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
@UseFilters(RestApiExceptionFilter)
export class OrbivaAdminController {
  constructor(
    private readonly orbivaAdminWorkspaceQueryService: OrbivaAdminWorkspaceQueryService,
    private readonly orbivaAdminWorkspaceProvisioningService: OrbivaAdminWorkspaceProvisioningService,
  ) {}

  @Get('health')
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Get('workspaces')
  async findAllWorkspaces(): Promise<OrbivaAdminWorkspaceDto[]> {
    return this.orbivaAdminWorkspaceQueryService.findAll();
  }

  @Post('workspaces')
  async createWorkspace(
    @Body() input: CreateOrbivaWorkspaceInput,
  ): Promise<OrbivaWorkspaceCreatedDto> {
    return this.orbivaAdminWorkspaceProvisioningService.create(input);
  }
}
