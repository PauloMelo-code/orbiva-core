import { Module } from '@nestjs/common';

import { KeyValuePairModule } from 'src/engine/core-modules/key-value-pair/key-value-pair.module';
import { OrbivaProductBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-product-brand.service';
import { OrbivaWorkspaceBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-workspace-brand.service';

@Module({
  imports: [KeyValuePairModule],
  providers: [OrbivaProductBrandService, OrbivaWorkspaceBrandService],
  exports: [OrbivaProductBrandService, OrbivaWorkspaceBrandService],
})
export class OrbivaBrandingModule {}
