import {
  getOrbivaEmailFrom,
  registerOrbivaWorkspaceBrandReader,
} from 'src/engine/core-modules/orbiva/branding/utils/get-orbiva-email-from.util';

const WORKSPACE_ID = '7f1c2b4e-1111-4a3b-9c2d-000000000001';
const CONFIG = {
  get: (key: string) =>
    ({ EMAIL_FROM_NAME: 'Orbiva CRM', EMAIL_FROM_ADDRESS: 'noreply@agency.test' })[
      key
    ],
} as never;

describe('getOrbivaEmailFrom', () => {
  it('uses the instance default before any brand reader is registered', async () => {
    expect(
      await getOrbivaEmailFrom(CONFIG, {
        workspaceId: WORKSPACE_ID,
        personName: 'Ana',
      }),
    ).toEqual({ from: '"Ana (via Orbiva CRM)" <noreply@agency.test>' });
  });

  it('uses the workspace sender name and reply-to when the workspace is known', async () => {
    registerOrbivaWorkspaceBrandReader({
      get: async (workspaceId) =>
        workspaceId === WORKSPACE_ID
          ? {
              accentColor: null,
              emailSenderName: 'Ótica X',
              emailReplyTo: 'contato@otica.test',
            }
          : { accentColor: null, emailSenderName: null, emailReplyTo: null },
    });

    expect(
      await getOrbivaEmailFrom(CONFIG, {
        workspaceId: WORKSPACE_ID,
        personName: 'Ana',
      }),
    ).toEqual({
      from: '"Ana (via Ótica X)" <noreply@agency.test>',
      replyTo: 'contato@otica.test',
    });
  });

  it('falls back to the instance default without a known workspace', async () => {
    expect(await getOrbivaEmailFrom(CONFIG, {})).toEqual({
      from: '"Orbiva CRM" <noreply@agency.test>',
    });
  });

  it('falls back to the instance default when the brand cannot be read', async () => {
    registerOrbivaWorkspaceBrandReader({
      get: async () => {
        throw new Error('db down');
      },
    });

    expect(
      await getOrbivaEmailFrom(CONFIG, { workspaceId: WORKSPACE_ID }),
    ).toEqual({ from: '"Orbiva CRM" <noreply@agency.test>' });
  });
});
