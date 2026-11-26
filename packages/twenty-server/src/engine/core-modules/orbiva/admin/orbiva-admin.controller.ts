import {
  Controller,
  Get,
  UseFilters,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';

import { RestApiExceptionFilter } from 'src/engine/api/rest/rest-api-exception.filter';
import { type OrbivaAdminWorkspaceDto } from 'src/engine/core-modules/orbiva/admin/dtos/orbiva-admin-workspace.dto';
import { OrbivaAdminSecretGuard } from 'src/engine/core-modules/orbiva/admin/guards/orbiva-admin-secret.guard';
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
  ) {}

  @Get('health')
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Get('workspaces')
  async findAllWorkspaces(): Promise<OrbivaAdminWorkspaceDto[]> {
    return this.orbivaAdminWorkspaceQueryService.findAll();
  }
}
