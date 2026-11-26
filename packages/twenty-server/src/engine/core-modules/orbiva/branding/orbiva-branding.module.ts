import { Module } from '@nestjs/common';

import { OrbivaProductBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-product-brand.service';

@Module({
  providers: [OrbivaProductBrandService],
  exports: [OrbivaProductBrandService],
})
export class OrbivaBrandingModule {}
