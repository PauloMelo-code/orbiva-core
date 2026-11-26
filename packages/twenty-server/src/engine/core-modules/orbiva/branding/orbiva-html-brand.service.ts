import { Injectable, Logger } from '@nestjs/common';

import { isDefined } from 'twenty-shared/utils';

import { OrbivaProductBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-product-brand.service';
import {
  ORBIVA_WEB_MANIFEST_PATH,
  OrbivaWebManifestService,
} from 'src/engine/core-modules/orbiva/branding/orbiva-web-manifest.service';
import {
  OrbivaWorkspaceBrandService,
  type OrbivaWorkspaceBrand,
} from 'src/engine/core-modules/orbiva/branding/orbiva-workspace-brand.service';
import { applyOrbivaBrandToHtml } from 'src/engine/core-modules/orbiva/branding/utils/apply-orbiva-brand-to-html.util';

// Single entry point for FrontendService, so the upstream patch stays one call.
@Injectable()
export class OrbivaHtmlBrandService {
  private readonly logger = new Logger(OrbivaHtmlBrandService.name);

  constructor(
    private readonly orbivaProductBrandService: OrbivaProductBrandService,
    private readonly orbivaWorkspaceBrandService: OrbivaWorkspaceBrandService,
    private readonly orbivaWebManifestService: OrbivaWebManifestService,
  ) {}

  async apply(
    html: string,
    workspace: { id: string; displayName?: string | null } | undefined,
  ): Promise<string> {
    return applyOrbivaBrandToHtml(html, {
      product: this.orbivaProductBrandService.get(),
      workspace: isDefined(workspace)
        ? {
            displayName: workspace.displayName ?? null,
            brand: await this.getWorkspaceBrandOrEmpty(workspace.id),
          }
        : null,
      manifestHref:
        this.orbivaWebManifestService.get() === null
          ? null
          : ORBIVA_WEB_MANIFEST_PATH,
    });
  }

  // Plain-text body of the 503 FrontendService sends when the page cannot be built.
  getUnavailableText(): string {
    return `Unable to load ${this.orbivaProductBrandService.get().productName}. Please try again.`;
  }

  // The page must still load with the default theme when the brand row cannot be read.
  private async getWorkspaceBrandOrEmpty(
    workspaceId: string,
  ): Promise<OrbivaWorkspaceBrand> {
    try {
      return await this.orbivaWorkspaceBrandService.get(workspaceId);
    } catch (error) {
      this.logger.error(
        `Unable to load the brand of workspace ${workspaceId}`,
        error,
      );

      return { accentColor: null, emailSenderName: null, emailReplyTo: null };
    }
  }
}
