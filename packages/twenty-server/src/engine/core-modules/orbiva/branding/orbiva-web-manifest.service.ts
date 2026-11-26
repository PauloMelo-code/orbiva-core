import { Injectable } from '@nestjs/common';

import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

import { OrbivaProductBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-product-brand.service';
import { buildOrbivaWebManifest } from 'src/engine/core-modules/orbiva/branding/utils/build-orbiva-web-manifest.util';

// Not /manifest.json: express.static would serve the upstream file first.
export const ORBIVA_WEB_MANIFEST_PATH = '/orbiva-brand/manifest.webmanifest';

// Same directory FrontendModule serves (its FRONTEND_PATH), one level deeper here.
const FRONT_MANIFEST_FILE = join(__dirname, '../../../../front/manifest.json');

@Injectable()
export class OrbivaWebManifestService {
  private readonly manifest: Record<string, unknown> | null;

  constructor(orbivaProductBrandService: OrbivaProductBrandService) {
    this.manifest = existsSync(FRONT_MANIFEST_FILE)
      ? buildOrbivaWebManifest(
          readFileSync(FRONT_MANIFEST_FILE, 'utf8'),
          orbivaProductBrandService.get().productName,
        )
      : null;
  }

  // null when the front is not served from this server (no file to brand).
  get(): Record<string, unknown> | null {
    return this.manifest;
  }
}
