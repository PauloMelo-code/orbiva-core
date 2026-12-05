import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { CoreEntityCacheModule } from 'src/engine/core-entity-cache/core-entity-cache.module';
import { ApiKeyModule } from 'src/engine/core-modules/api-key/api-key.module';
import { ApplicationModule } from 'src/engine/core-modules/application/application.module';
import { DomainServerConfigModule } from 'src/engine/core-modules/domain/domain-server-config/domain-server-config.module';
import { SubdomainManagerModule } from 'src/engine/core-modules/domain/subdomain-manager/subdomain-manager.module';
import { WorkspaceDomainsModule } from 'src/engine/core-modules/domain/workspace-domains/workspace-domains.module';
import { OnboardingModule } from 'src/engine/core-modules/onboarding/onboarding.module';
import { OrbivaAdminController } from 'src/engine/core-modules/orbiva/admin/orbiva-admin.controller';
import { OrbivaAdminSecretGuard } from 'src/engine/core-modules/orbiva/admin/guards/orbiva-admin-secret.guard';
import { OrbivaAdminPasswordLinkService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-password-link.service';
import { OrbivaAdminWorkspaceAccessService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-access.service';
import { OrbivaAdminWorkspaceProvisioningService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-provisioning.service';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { OrbivaAdminWorkspaceSettingsService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-settings.service';
import { OrbivaAdminWorkspaceRoleService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-role.service';
import { OrbivaBrandingModule } from 'src/engine/core-modules/orbiva/branding/orbiva-branding.module';
import { PublicDomainEntity } from 'src/engine/core-modules/public-domain/public-domain.entity';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { UserWorkspaceModule } from 'src/engine/core-modules/user-workspace/user-workspace.module';
import { UserEntity } from 'src/engine/core-modules/user/user.entity';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { WorkspaceModule } from 'src/engine/core-modules/workspace/workspace.module';
import { RoleAssignmentModule } from 'src/engine/permissions/role-assignment/role-assignment.module';
import { WorkspaceCacheModule } from 'src/engine/workspace-cache/workspace-cache.module';

// ResetPasswordService is resolved through ModuleRef because AuthModule does not export it.
@Module({
  imports: [
    TypeOrmModule.forFeature([
      WorkspaceEntity,
      UserWorkspaceEntity,
      UserEntity,
      PublicDomainEntity,
    ]),
    ApiKeyModule,
    ApplicationModule,
    CoreEntityCacheModule,
    DomainServerConfigModule,
    OnboardingModule,
    OrbivaBrandingModule,
    RoleAssignmentModule,
    SubdomainManagerModule,
    UserWorkspaceModule,
    WorkspaceDomainsModule,
    WorkspaceCacheModule,
    WorkspaceModule,
  ],
  controllers: [OrbivaAdminController],
  providers: [
    OrbivaAdminSecretGuard,
    OrbivaAdminWorkspaceQueryService,
    OrbivaAdminWorkspaceProvisioningService,
    OrbivaAdminPasswordLinkService,
    OrbivaAdminWorkspaceAccessService,
    OrbivaAdminWorkspaceSettingsService,
    OrbivaAdminWorkspaceRoleService,
  ],
})
export class OrbivaAdminModule {}
