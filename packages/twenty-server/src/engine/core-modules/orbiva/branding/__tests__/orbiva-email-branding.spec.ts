import {
  SendApprovedAccessDomainValidation,
  SendInviteLinkEmail,
  renderEmail,
} from 'twenty-emails';

// Renders real twenty-emails templates: no Twenty logo, footer, address or "What is Twenty".
describe('e-mail branding', () => {
  // renderEmail needs real timers; the server jest config fakes them.
  beforeAll(() => {
    jest.useRealTimers();
  });

  afterAll(() => {
    jest.useFakeTimers();
  });

  beforeEach(() => {
    process.env.SERVER_URL = 'https://crm.agency.test';
    process.env.ORBIVA_PRODUCT_NAME = 'Ótica CRM';
    process.env.ORBIVA_SOURCE_CODE_URL = 'https://github.com/agency/orbiva-core';
  });

  const renderInvite = (
    locale: Parameters<typeof SendInviteLinkEmail>[0]['locale'] = 'en',
  ) =>
    renderEmail(
      SendInviteLinkEmail({
        link: 'https://crm.agency.test/invite/token',
        workspace: { name: 'Ótica X', logo: undefined },
        sender: { email: 'ana@otica.test', firstName: 'Ana', lastName: 'B' },
        serverUrl: 'https://crm.agency.test',
        locale,
      }),
    );

  it('labels the source link in Portuguese for pt-BR', async () => {
    const html = await renderInvite('pt-BR');

    expect(html).toContain('Código-fonte');
    expect(html).not.toContain('Source code');
  });

  it('labels the source link in English for en and for an unknown locale', async () => {
    expect(await renderInvite('en')).toContain('Source code');
    expect(
      await renderInvite(
        'xx-XX' as Parameters<typeof SendInviteLinkEmail>[0]['locale'],
      ),
    ).toContain('Source code');
  });

  it('loads the logo from the server and shows the product footer with the source link', async () => {
    const html = await renderInvite();

    expect(html).toContain(
      'https://crm.agency.test/images/orbiva/app-icon-192.png',
    );
    expect(html).not.toContain('/images/icons/');
    expect(html).toContain('Ótica CRM');
    expect(html).toContain('href="https://github.com/agency/orbiva-core"');
    expect(html).toContain('Source code');
  });

  it('carries no Twenty host, address or pitch', async () => {
    const html = await renderInvite();

    expect(html).not.toMatch(
      /app\.twenty\.com|twenty\.com\/|github\.com\/twentyhq|docs\.twenty\.com|twentyhq\.github\.io/,
    );
    expect(html).not.toContain('Public Benefit Corporation');
    expect(html).not.toContain('San Francisco');
    expect(html).not.toMatch(/What is (Twenty|Ótica CRM)\?/);
  });

  it('hides the source link when no source code url is configured', async () => {
    delete process.env.ORBIVA_SOURCE_CODE_URL;

    const html = await renderInvite();

    expect(html).toContain('Ótica CRM');
    expect(html).not.toContain('Source code');
  });

  it('does not fall back to the Twenty placeholder workspace logo', async () => {
    const html = await renderEmail(
      SendApprovedAccessDomainValidation({
        link: 'https://crm.agency.test/validate',
        domain: 'otica.test',
        workspace: { name: 'Ótica X', logo: undefined },
        sender: { email: 'ana@otica.test', firstName: 'Ana', lastName: 'B' },
        serverUrl: 'https://crm.agency.test',
        locale: 'en',
      }),
    );

    expect(html).not.toContain('twentyhq.github.io');
    expect(html).toContain('/images/orbiva/app-icon-192.png');
    expect(html).not.toContain('/images/icons/');
  });

  it('paints the call-to-action button in the product violet', async () => {
    const html = await renderInvite();

    expect(html).toMatch(/background:\s*#5B3DF0/i);
  });
});
