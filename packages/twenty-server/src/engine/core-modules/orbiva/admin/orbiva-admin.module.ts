import { Module } from '@nestjs/common';

import { OrbivaAdminController } from 'src/engine/core-modules/orbiva/admin/orbiva-admin.controller';
import { OrbivaAdminSecretGuard } from 'src/engine/core-modules/orbiva/admin/guards/orbiva-admin-secret.guard';

@Module({
  controllers: [OrbivaAdminController],
  providers: [OrbivaAdminSecretGuard],
})
export class OrbivaAdminModule {}
