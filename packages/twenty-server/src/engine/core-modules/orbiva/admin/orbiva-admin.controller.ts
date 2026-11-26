import {
  Controller,
  Get,
  UseFilters,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';

import { RestApiExceptionFilter } from 'src/engine/api/rest/rest-api-exception.filter';
import { OrbivaAdminSecretGuard } from 'src/engine/core-modules/orbiva/admin/guards/orbiva-admin-secret.guard';
import { NoPermissionGuard } from 'src/engine/guards/no-permission.guard';
import { PublicEndpointGuard } from 'src/engine/guards/public-endpoint.guard';

// Server-to-server API for the agency panel; no user session, only the shared secret.
@Controller('orbiva-admin')
@UseGuards(PublicEndpointGuard, OrbivaAdminSecretGuard, NoPermissionGuard)
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
@UseFilters(RestApiExceptionFilter)
export class OrbivaAdminController {
  @Get('health')
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
