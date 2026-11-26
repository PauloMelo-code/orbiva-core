import { Test } from '@nestjs/testing';

import { OrbivaHtmlBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-html-brand.service';
import { OrbivaProductBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-product-brand.service';
import { OrbivaWorkspaceBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-workspace-brand.service';

const TEMPLATE = '<html><head><title>Twenty</title></head><body></body></html>';
const WORKSPACE = { id: '7f1c2b4e-1111-4a3b-9c2d-000000000001', displayName: 'X' };

describe('OrbivaHtmlBrandService', () => {
  const workspaceBrandService = { get: jest.fn() };
  let service: OrbivaHtmlBrandService;

  beforeEach(async () => {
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

  it('serves the default theme when no workspace is resolved', async () => {
    const html = await service.apply(TEMPLATE, undefined);

    expect(html).toContain('<title>Ótica CRM</title>');
    expect(html).not.toContain('<style');
  });

  it('still serves the page with the default theme when the brand cannot be read', async () => {
    workspaceBrandService.get.mockRejectedValue(new Error('db down'));

    const html = await service.apply(TEMPLATE, WORKSPACE);

    expect(html).toContain('<script id="orbiva-brand" type="application/json">');
    expect(html).not.toContain('<style');
  });
});
