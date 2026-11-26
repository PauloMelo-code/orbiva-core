import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import request from 'supertest';

import { OrbivaWebManifestController } from 'src/engine/core-modules/orbiva/branding/orbiva-web-manifest.controller';
import {
  ORBIVA_WEB_MANIFEST_PATH,
  OrbivaWebManifestService,
} from 'src/engine/core-modules/orbiva/branding/orbiva-web-manifest.service';

describe('OrbivaWebManifestController', () => {
  const webManifestService = { get: jest.fn() };
  let app: INestApplication;

  beforeAll(async () => {
    const testingModule = await Test.createTestingModule({
      controllers: [OrbivaWebManifestController],
      providers: [
        { provide: OrbivaWebManifestService, useValue: webManifestService },
      ],
    }).compile();

    app = testingModule.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves the branded manifest without authentication', async () => {
    webManifestService.get.mockReturnValue({
      name: 'Ótica CRM',
      short_name: 'Ótica CRM',
    });

    const response = await request(app.getHttpServer()).get(
      ORBIVA_WEB_MANIFEST_PATH,
    );

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(
      /^application\/manifest\+json/,
    );
    expect(JSON.parse(response.text)).toEqual({
      name: 'Ótica CRM',
      short_name: 'Ótica CRM',
    });
  });

  it('answers 404 when there is no manifest to brand', async () => {
    webManifestService.get.mockReturnValue(null);

    const response = await request(app.getHttpServer()).get(
      ORBIVA_WEB_MANIFEST_PATH,
    );

    expect(response.status).toBe(404);
  });
});
