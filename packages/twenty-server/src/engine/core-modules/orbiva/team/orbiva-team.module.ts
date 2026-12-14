import { Module } from '@nestjs/common';

import { TokenModule } from 'src/engine/core-modules/auth/token/token.module';
import { OrbivaTeamController } from 'src/engine/core-modules/orbiva/team/orbiva-team.controller';
import { OrbivaTeamService } from 'src/engine/core-modules/orbiva/team/orbiva-team.service';
import { RoleAssignmentModule } from 'src/engine/permissions/role-assignment/role-assignment.module';
import { WorkspaceCacheStorageModule } from 'src/engine/workspace-cache-storage/workspace-cache-storage.module';
import { WorkspaceCacheModule } from 'src/engine/workspace-cache/workspace-cache.module';

// TokenModule and WorkspaceCacheStorageModule are for the controller's JwtAuthGuard.
@Module({
  imports: [
    TokenModule,
    WorkspaceCacheStorageModule,
    WorkspaceCacheModule,
    RoleAssignmentModule,
  ],
  controllers: [OrbivaTeamController],
  providers: [OrbivaTeamService],
})
export class OrbivaTeamModule {}
