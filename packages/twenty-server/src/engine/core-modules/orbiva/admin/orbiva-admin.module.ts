import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { OrbivaAdminController } from 'src/engine/core-modules/orbiva/admin/orbiva-admin.controller';
import { OrbivaAdminSecretGuard } from 'src/engine/core-modules/orbiva/admin/guards/orbiva-admin-secret.guard';
import { OrbivaAdminWorkspaceQueryService } from 'src/engine/core-modules/orbiva/admin/services/orbiva-admin-workspace-query.service';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';

@Module({
  imports: [TypeOrmModule.forFeature([WorkspaceEntity, UserWorkspaceEntity])],
  controllers: [OrbivaAdminController],
  providers: [OrbivaAdminSecretGuard, OrbivaAdminWorkspaceQueryService],
})
export class OrbivaAdminModule {}
