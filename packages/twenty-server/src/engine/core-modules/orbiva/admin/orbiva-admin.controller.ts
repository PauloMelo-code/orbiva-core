import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseFilters,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';

import { RestApiExceptionFilter } from 'src/engine/api/rest/rest-api-exception.filter';
import { AssignOrbivaMemberRoleInput } from 'src/engine/core-modules/orbiva/admin/dtos/assign-orbiva-member-role.input';
import { CreateOrbivaApiKeyInput } from 'src/engine/core-modules/orbiva/admin/dtos/create-orbiva-api-key.input';
import { CreateOrbivaWorkspaceInput } from 'src/engine/core-modules/orbiva/admin/dtos/create-orbiva-workspace.input';
import { type OrbivaAdminWorkspaceDto } from 'src/engine/core-modules/orbiva/admin/dtos/orbiva-admin-workspace.dto';
import { SetOrbivaCustomDomainInput } from 'src/engine/core-modules/orbiva/admin/dtos/set-orbiva-custom-domain.input';
import { SetOrbivaWorkspaceBrandInput } from 'src/engine/core-modules/orbiva/admin/dtos/set-orbiva-workspace-brand.input';
import { UpdateOrbivaWorkspaceInput } from 'src/engine/core-modules/orbiva/admin/dtos/update-orbiva-workspace.input';
import { type OrbivaWorkspaceCreatedDto } from 'src/engine/core-modules/orbiva/admin/dtos/orbiva-workspace-created.dto';
import { OrbivaAdminSecretGuard } from 'src/engine/core-modules/orbiva/admin/guards/orbiva-admin-secret.guard';
import { OrbivaAdminPasswordLinkService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-password-link.service';
import {
  OrbivaAdminWorkspaceAccessService,
  type OrbivaApiKeyCreatedDto,
  type OrbivaWorkspaceActivationDto,
} from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-access.service';
import { OrbivaAdminWorkspaceProvisioningService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-provisioning.service';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import {
  OrbivaAdminWorkspaceRoleService,
  type OrbivaDefaultRoleSetDto,
  type OrbivaMemberRoleAssignedDto,
  type OrbivaWorkspaceRoleDto,
} from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-role.service';
import { OrbivaAdminWorkspaceSettingsService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-settings.service';
import {
  OrbivaWorkspaceBrandService,
  type OrbivaWorkspaceBrand,
} from 'src/engine/core-modules/orbiva/branding/orbiva-workspace-brand.service';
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
    private readonly orbivaAdminWorkspaceAccessService: OrbivaAdminWorkspaceAccessService,
    private readonly orbivaAdminWorkspaceSettingsService: OrbivaAdminWorkspaceSettingsService,
    private readonly orbivaAdminWorkspaceRoleService: OrbivaAdminWorkspaceRoleService,
    private readonly orbivaAdminPasswordLinkService: OrbivaAdminPasswordLinkService,
    private readonly orbivaWorkspaceBrandService: OrbivaWorkspaceBrandService,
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

  @Post('workspaces/:workspaceId/api-keys')
  async createApiKey(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Body() input: CreateOrbivaApiKeyInput,
  ): Promise<OrbivaApiKeyCreatedDto> {
    return this.orbivaAdminWorkspaceAccessService.createApiKey(
      workspaceId,
      input,
    );
  }

  @Post('workspaces/:workspaceId/suspend')
  @HttpCode(HttpStatus.OK)
  async suspendWorkspace(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
  ): Promise<OrbivaWorkspaceActivationDto> {
    return this.orbivaAdminWorkspaceAccessService.suspend(workspaceId);
  }

  @Post('workspaces/:workspaceId/reactivate')
  @HttpCode(HttpStatus.OK)
  async reactivateWorkspace(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
  ): Promise<OrbivaWorkspaceActivationDto> {
    return this.orbivaAdminWorkspaceAccessService.reactivate(workspaceId);
  }

  @Put('workspaces/:workspaceId/custom-domain')
  async setCustomDomain(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Body() input: SetOrbivaCustomDomainInput,
  ): Promise<OrbivaAdminWorkspaceDto> {
    return this.orbivaAdminWorkspaceSettingsService.setCustomDomain(
      workspaceId,
      input.customDomain,
    );
  }

  @Patch('workspaces/:workspaceId')
  async updateWorkspace(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Body() input: UpdateOrbivaWorkspaceInput,
  ): Promise<OrbivaAdminWorkspaceDto> {
    return this.orbivaAdminWorkspaceSettingsService.updateDisplayName(
      workspaceId,
      input.displayName,
    );
  }

  @Get('workspaces/:workspaceId/brand')
  async getBrand(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
  ): Promise<OrbivaWorkspaceBrand> {
    await this.orbivaAdminWorkspaceQueryService.findOneOrThrow(workspaceId);

    return this.orbivaWorkspaceBrandService.get(workspaceId);
  }

  @Put('workspaces/:workspaceId/brand')
  async setBrand(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Body() input: SetOrbivaWorkspaceBrandInput,
  ): Promise<OrbivaWorkspaceBrand> {
    await this.orbivaAdminWorkspaceQueryService.findOneOrThrow(workspaceId);

    return this.orbivaWorkspaceBrandService.set(workspaceId, {
      accentColor: input.accentColor,
      emailSenderName: input.emailSenderName,
      emailReplyTo: input.emailReplyTo,
    });
  }

  @Get('workspaces/:workspaceId/roles')
  async listRoles(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
  ): Promise<OrbivaWorkspaceRoleDto[]> {
    return this.orbivaAdminWorkspaceRoleService.listRoles(workspaceId);
  }

  @Put('workspaces/:workspaceId/default-role')
  async setDefaultRole(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Body() input: AssignOrbivaMemberRoleInput,
  ): Promise<OrbivaDefaultRoleSetDto> {
    return this.orbivaAdminWorkspaceRoleService.setDefaultRole(
      workspaceId,
      input.roleUniversalIdentifier,
    );
  }

  @Put('workspaces/:workspaceId/members/:userId/role')
  async assignMemberRole(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() input: AssignOrbivaMemberRoleInput,
  ): Promise<OrbivaMemberRoleAssignedDto> {
    return this.orbivaAdminWorkspaceRoleService.assignRole(
      workspaceId,
      userId,
      input.roleUniversalIdentifier,
    );
  }

  @Post('workspaces/:workspaceId/members/:userId/password-link')
  async issuePasswordLink(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<{ passwordSetupUrl: string }> {
    return this.orbivaAdminPasswordLinkService.issueForMember(
      workspaceId,
      userId,
    );
  }
}
