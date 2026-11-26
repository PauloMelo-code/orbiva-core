import {
  Controller,
  Get,
  Header,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';

import { OrbivaWebManifestService } from 'src/engine/core-modules/orbiva/branding/orbiva-web-manifest.service';
import { NoPermissionGuard } from 'src/engine/guards/no-permission.guard';
import { PublicEndpointGuard } from 'src/engine/guards/public-endpoint.guard';

// The browser fetches the manifest before any login, like the upstream static file.
@Controller('orbiva-brand')
export class OrbivaWebManifestController {
  constructor(
    private readonly orbivaWebManifestService: OrbivaWebManifestService,
  ) {}

  @Get('manifest.webmanifest')
  @UseGuards(PublicEndpointGuard, NoPermissionGuard)
  @Header('Content-Type', 'application/manifest+json')
  getManifest(): Record<string, unknown> {
    const manifest = this.orbivaWebManifestService.get();

    if (manifest === null) {
      throw new NotFoundException();
    }

    return manifest;
  }
}
