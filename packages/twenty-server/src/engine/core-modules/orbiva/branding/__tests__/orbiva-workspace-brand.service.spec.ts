import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { KeyValuePairType } from 'src/engine/core-modules/key-value-pair/key-value-pair.entity';
import { KeyValuePairService } from 'src/engine/core-modules/key-value-pair/key-value-pair.service';
import { SetOrbivaWorkspaceBrandInput } from 'src/engine/core-modules/orbiva/admin/dtos/set-orbiva-workspace-brand.input';
import { OrbivaWorkspaceBrandService } from 'src/engine/core-modules/orbiva/branding/orbiva-workspace-brand.service';

const WORKSPACE_ID = '7f1c2b4e-1111-4a3b-9c2d-000000000001';
const EMPTY_BRAND = {
  accentColor: null,
  emailSenderName: null,
  emailReplyTo: null,
};

// In-memory stand-in for core.keyValuePair, keyed like its unique index (key, workspaceId).
const createKeyValueStore = () => {
  const rows = new Map<string, { type: KeyValuePairType; value: unknown }>();

  return {
    rows,
    get: async ({ workspaceId, key }: { workspaceId: string; key: string }) => {
      const row = rows.get(`${key}|${workspaceId}`);

      return row ? [{ ...row, key, workspaceId, userId: null }] : [];
    },
    set: async ({
      workspaceId,
      key,
      value,
      type,
    }: {
      workspaceId: string;
      key: string;
      value: unknown;
      type: KeyValuePairType;
    }) => {
      rows.set(`${key}|${workspaceId}`, { type, value });
    },
  };
};

const validateBrandInput = async (body: object) =>
  validate(plainToInstance(SetOrbivaWorkspaceBrandInput, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

describe('OrbivaWorkspaceBrandService', () => {
  let store: ReturnType<typeof createKeyValueStore>;
  let service: OrbivaWorkspaceBrandService;

  beforeEach(async () => {
    store = createKeyValueStore();

    const testingModule = await Test.createTestingModule({
      providers: [
        OrbivaWorkspaceBrandService,
        { provide: KeyValuePairService, useValue: store },
      ],
    }).compile();

    service = testingModule.get(OrbivaWorkspaceBrandService);
  });

  it('returns nulls when the workspace has no brand row', async () => {
    expect(await service.get(WORKSPACE_ID)).toEqual(EMPTY_BRAND);
  });

  it('returns nulls when the stored colour is not #RRGGBB', async () => {
    store.rows.set(`orbiva.branding|${WORKSPACE_ID}`, {
      type: KeyValuePairType.USER_VARIABLE,
      value: {
        accentColor: 'red;}</style><script>alert(1)</script>',
        emailSenderName: 'Ótica X',
        emailReplyTo: null,
      },
    });

    expect(await service.get(WORKSPACE_ID)).toEqual(EMPTY_BRAND);
  });

  it('returns nulls when the stored value is not an object', async () => {
    store.rows.set(`orbiva.branding|${WORKSPACE_ID}`, {
      type: KeyValuePairType.USER_VARIABLE,
      value: 'oops',
    });

    expect(await service.get(WORKSPACE_ID)).toEqual(EMPTY_BRAND);
  });

  it('stores the brand with a lower-case colour and replaces the existing row', async () => {
    await service.set(WORKSPACE_ID, {
      accentColor: '#AA00FF',
      emailSenderName: 'Ótica X',
      emailReplyTo: 'contato@otica.test',
    });

    const result = await service.set(WORKSPACE_ID, {
      accentColor: '#1A2B3C',
      emailSenderName: ' Ótica Y ',
      emailReplyTo: null,
    });

    const expected = {
      accentColor: '#1a2b3c',
      emailSenderName: 'Ótica Y',
      emailReplyTo: null,
    };

    expect(result).toEqual(expected);
    expect(store.rows.size).toBe(1);
    expect(store.rows.get(`orbiva.branding|${WORKSPACE_ID}`)).toEqual({
      type: KeyValuePairType.USER_VARIABLE,
      value: expected,
    });
    expect(await service.get(WORKSPACE_ID)).toEqual(expected);
  });

  it.each([
    ['a line break in the sender name', { emailSenderName: 'Ana\nBcc: x' }],
    ['a quote in the sender name', { emailSenderName: 'Ana "X"' }],
    ['an invalid colour', { accentColor: '#fff' }],
    ['an invalid reply-to', { emailReplyTo: 'not-an-email' }],
  ])('refuses %s and writes nothing', async (_, override) => {
    await expect(
      service.set(WORKSPACE_ID, { ...EMPTY_BRAND, ...override }),
    ).rejects.toThrow(BadRequestException);
    expect(store.rows.size).toBe(0);
  });

  describe('SetOrbivaWorkspaceBrandInput', () => {
    it('accepts a full brand and an all-null brand', async () => {
      expect(
        await validateBrandInput({
          accentColor: '#1A2b3C',
          emailSenderName: 'Ótica X',
          emailReplyTo: 'contato@otica.test',
        }),
      ).toHaveLength(0);
      expect(await validateBrandInput(EMPTY_BRAND)).toHaveLength(0);
    });

    it.each([
      { accentColor: '#fff' },
      { accentColor: '#123456;}' },
      { emailSenderName: 'Ana\nBcc: x' },
      { emailSenderName: 'Ana "X"' },
      { emailSenderName: '<b>Ana</b>' },
      { emailSenderName: '' },
      { emailSenderName: 'x'.repeat(61) },
      { emailReplyTo: 'not-an-email' },
      { extra: true },
    ])('refuses %p', async (override) => {
      expect(
        await validateBrandInput({ ...EMPTY_BRAND, ...override }),
      ).not.toHaveLength(0);
    });

    it('refuses a body that omits a field', async () => {
      expect(
        await validateBrandInput({ accentColor: null, emailSenderName: null }),
      ).not.toHaveLength(0);
    });
  });
});
