import { Module } from '@nestjs/common';

import { KeyValuePairModule } from 'src/engine/core-modules/key-value-pair/key-value-pair.module';
import { OrbivaHtmlBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-html-brand.service';
import { OrbivaProductBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-product-brand.service';
import { OrbivaWebManifestController } from 'src/engine/core-modules/orbiva/branding/orbiva-web-manifest.controller';
import { OrbivaWebManifestService } from 'src/engine/core-modules/orbiva/branding/orbiva-web-manifest.service';
import { OrbivaWorkspaceBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-workspace-brand.service';
import { registerOrbivaWorkspaceBrandReader } from 'src/engine/core-modules/orbiva/branding/utils/get-orbiva-email-from.util';

@Module({
  imports: [KeyValuePairModule],
  controllers: [OrbivaWebManifestController],
  providers: [
    OrbivaProductBrandService,
    OrbivaWorkspaceBrandService,
    OrbivaHtmlBrandService,
    OrbivaWebManifestService,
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
