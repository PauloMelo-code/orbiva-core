import { SendInviteLinkEmail, renderEmail } from 'twenty-emails';

import { I18nService } from 'src/engine/core-modules/i18n/i18n.service';

// End to end over the real compiled catalogs: the name comes from ORBIVA_PRODUCT_NAME,
// which OrbivaProductBrandService exports at boot.
describe('rebranded translations', () => {
  // renderEmail needs real timers; the server jest config fakes them.
  beforeAll(() => {
    jest.useRealTimers();
  });

  afterAll(() => {
    jest.useFakeTimers();
  });

  beforeEach(() => {
    process.env.ORBIVA_PRODUCT_NAME = 'Ótica CRM';
  });

  it('renames Twenty in server messages but keeps the ones that name it on purpose', async () => {
    const i18nService = new I18nService();

    await i18nService.loadTranslations();

    expect(i18nService.translateMessage({ messageId: 'TVkCrJ' })).toBe(
      'Welcome to Ótica CRM: Please Confirm Your Email',
    );
    expect(
      i18nService.translateMessage({ messageId: 'TVkCrJ', locale: 'pt-BR' }),
    ).not.toMatch(/\bTwenty\b/);
    expect(i18nService.translateMessage({ messageId: 'zISk4k' })).toContain(
      'Twenty server',
    );
  });

  it('renames Twenty in e-mail texts', async () => {
    const html = await renderEmail(
      SendInviteLinkEmail({
        link: 'https://crm.agency.test/invite/token',
        workspace: { name: 'Ótica X', logo: undefined },
        sender: { email: 'ana@otica.test', firstName: 'Ana', lastName: 'B' },
        serverUrl: 'https://crm.agency.test',
        locale: 'en',
      }),
    );

    expect(html).toContain('Join your team on Ótica CRM');
    expect(html).not.toContain('Join your team on Twenty');
  });
});
