import { SignInUpService } from 'src/engine/core-modules/auth/services/sign-in-up.service';
import { type TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';
import { AuthProviderEnum } from 'src/engine/core-modules/workspace/types/workspace.type';

// Orbiva hook in SignInUpService.computePartialUserFromUserPayload: a new user (invitation, SSO,
// API sign-up) starts in ORBIVA_DEFAULT_USER_LOCALE, not in the language the browser sent.
const buildService = (configuredLocale: string | undefined) => {
  const service = Object.create(SignInUpService.prototype) as SignInUpService;

  Object.assign(service, {
    twentyConfigService: {
      get: (key: string) =>
        key === 'ORBIVA_DEFAULT_USER_LOCALE' ? configuredLocale : undefined,
    } as unknown as TwentyConfigService,
  });

  return service;
};

const SSO_PARAMS = { provider: AuthProviderEnum.Google } as never;

describe('new user locale (Orbiva)', () => {
  it('ignores the browser language and uses the Orbiva default', async () => {
    const user = await buildService('pt-BR').computePartialUserFromUserPayload(
      { email: 'invitee@example.test', locale: 'en' } as never,
      SSO_PARAMS,
    );

    expect(user.locale).toBe('pt-BR');
  });

  it('falls back to pt-BR when nothing was sent or the setting is invalid', async () => {
    const user = await buildService('xx').computePartialUserFromUserPayload(
      { email: 'invitee@example.test' } as never,
      SSO_PARAMS,
    );

    expect(user.locale).toBe('pt-BR');
  });

  it('follows the configured default', async () => {
    const user = await buildService('es-ES').computePartialUserFromUserPayload(
      { email: 'invitee@example.test', locale: 'en' } as never,
      SSO_PARAMS,
    );

    expect(user.locale).toBe('es-ES');
  });
});
