import { Module } from '@nestjs/common';

import { KeyValuePairModule } from 'src/engine/core-modules/key-value-pair/key-value-pair.module';
import { OrbivaHtmlBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-html-brand.service';
import { OrbivaProductBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-product-brand.service';
import { OrbivaWorkspaceBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-workspace-brand.service';
import { registerOrbivaWorkspaceBrandReader } from 'src/engine/core-modules/orbiva/branding/utils/get-orbiva-email-from.util';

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
export class OrbivaBrandingModule {
  constructor(orbivaWorkspaceBrandService: OrbivaWorkspaceBrandService) {
    // Lets the upstream mail senders read the workspace brand without a new dependency.
    registerOrbivaWorkspaceBrandReader(orbivaWorkspaceBrandService);
  }
}
