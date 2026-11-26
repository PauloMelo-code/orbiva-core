import { Module } from '@nestjs/common';

import { KeyValuePairModule } from 'src/engine/core-modules/key-value-pair/key-value-pair.module';
import { OrbivaHtmlBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-html-brand.service';
import { OrbivaProductBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-product-brand.service';
import { OrbivaWorkspaceBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-workspace-brand.service';

@Module({
  imports: [KeyValuePairModule],
  providers: [
    OrbivaProductBrandService,
    OrbivaWorkspaceBrandService,
    OrbivaHtmlBrandService,
  ],
  exports: [
    OrbivaProductBrandService,
    OrbivaWorkspaceBrandService,
    OrbivaHtmlBrandService,
  ],
})
export class OrbivaBrandingModule {}
