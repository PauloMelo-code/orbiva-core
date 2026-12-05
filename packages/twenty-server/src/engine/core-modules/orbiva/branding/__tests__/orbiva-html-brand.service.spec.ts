import { Test } from '@nestjs/testing';

import { OrbivaHtmlBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-html-brand.service';
import { OrbivaProductBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-product-brand.service';
import { OrbivaWebManifestService } from 'src/engine/core-modules/orbiva/branding/orbiva-web-manifest.service';
import { OrbivaWorkspaceBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-workspace-brand.service';

const TEMPLATE =
  '<html><head><link rel="manifest" href="/manifest.json" crossorigin="use-credentials" /><title>Twenty</title></head><body></body></html>';
const WORKSPACE = { id: '7f1c2b4e-1111-4a3b-9c2d-000000000001', displayName: 'X' };

describe('OrbivaHtmlBrandService', () => {
  const workspaceBrandService = { get: jest.fn() };
  const webManifestService = { get: jest.fn() };
  let service: OrbivaHtmlBrandService;

  beforeEach(async () => {
    webManifestService.get.mockReturnValue(null);

    const testingModule = await Test.createTestingModule({
      providers: [
        OrbivaHtmlBrandService,
        {
          provide: OrbivaProductBrandService,
          useValue: {
            get: () => ({
              productName: 'Ótica CRM',
              description: 'CRM',
              sourceCodeUrl: null,
              docsUrl: null,
              termsUrl: null,
              privacyUrl: null,
              supportUrl: null,
            }),
          },
        },
        { provide: OrbivaWorkspaceBrandService, useValue: workspaceBrandService },
        { provide: OrbivaWebManifestService, useValue: webManifestService },
      ],
    }).compile();

    service = testingModule.get(OrbivaHtmlBrandService);
  });

  it('applies the workspace accent colour', async () => {
    workspaceBrandService.get.mockResolvedValue({
      accentColor: '#aa00ff',
      emailSenderName: null,
      emailReplyTo: null,
    });

    const html = await service.apply(TEMPLATE, WORKSPACE);

    expect(html).toContain('<title>Ótica CRM</title>');
    expect(html).toContain('<style id="orbiva-workspace-accent">');
  });

  it('serves the product accent when no workspace is resolved', async () => {
    const html = await service.apply(TEMPLATE, undefined);

    expect(html).toContain('<title>Ótica CRM</title>');
    expect(html).toContain('--t-color-blue:#5b3df0;');
  });

  it('still serves the page with the product accent when the brand cannot be read', async () => {
    workspaceBrandService.get.mockRejectedValue(new Error('db down'));

    const html = await service.apply(TEMPLATE, WORKSPACE);

    expect(html).toContain('<script id="orbiva-brand" type="application/json">');
    expect(html).toContain('--t-color-blue:#5b3df0;');
  });

  it('points the manifest link at the branded manifest when it is available', async () => {
    webManifestService.get.mockReturnValue({ name: 'Ótica CRM' });

    const html = await service.apply(TEMPLATE, undefined);

    expect(html).toContain(
      '<link rel="manifest" href="/orbiva-brand/manifest.webmanifest" crossorigin="use-credentials" />',
    );
  });

  it('keeps the upstream manifest link when there is no manifest to brand', async () => {
    const html = await service.apply(TEMPLATE, undefined);

    expect(html).toContain('<link rel="manifest" href="/manifest.json"');
  });

  it('names the product in the 503 text', () => {
    expect(service.getUnavailableText()).toBe(
      'Unable to load Ótica CRM. Please try again.',
    );
  });
});
