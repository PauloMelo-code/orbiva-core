import {
  type ExecutionContext,
  ForbiddenException,
  Logger,
} from '@nestjs/common';

import {
  ORBIVA_ADMIN_SECRET_HEADER,
  OrbivaAdminSecretGuard,
} from 'src/engine/core-modules/orbiva/admin/guards/orbiva-admin-secret.guard';
import { type TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';

const SECRET = 'a'.repeat(32) + 'b'.repeat(32);

const buildGuard = (configuredSecret: string | undefined) =>
  new OrbivaAdminSecretGuard({
    get: jest.fn().mockReturnValue(configuredSecret),
  } as unknown as TwentyConfigService);

const buildContext = (request: {
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, string>;
  method?: string;
  path?: string;
}) =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

const withHeader = (value: string | undefined) =>
  buildContext({ headers: { [ORBIVA_ADMIN_SECRET_HEADER]: value } });

describe('OrbivaAdminSecretGuard', () => {
  it('refuses when the secret is not configured', () => {
    expect(() => buildGuard(undefined).canActivate(withHeader(SECRET))).toThrow(
      ForbiddenException,
    );
  });

  it('refuses when the configured secret is shorter than 32 chars', () => {
    const shortSecret = 'x'.repeat(31);

    expect(() =>
      buildGuard(shortSecret).canActivate(withHeader(shortSecret)),
    ).toThrow(ForbiddenException);
  });

  it('refuses when the header is missing', () => {
    expect(() => buildGuard(SECRET).canActivate(withHeader(undefined))).toThrow(
      ForbiddenException,
    );
  });

  it('refuses a header of a different length', () => {
    expect(() =>
      buildGuard(SECRET).canActivate(withHeader(`${SECRET}x`)),
    ).toThrow(ForbiddenException);
  });

  it('refuses a wrong header of the same length', () => {
    expect(() =>
      buildGuard(SECRET).canActivate(withHeader('c'.repeat(SECRET.length))),
    ).toThrow(ForbiddenException);
  });

  it('accepts the exact secret', () => {
    expect(buildGuard(SECRET).canActivate(withHeader(SECRET))).toBe(true);
  });

  it('ignores a secret passed in the query string', () => {
    const context = buildContext({
      headers: {},
      query: { secret: SECRET, [ORBIVA_ADMIN_SECRET_HEADER]: SECRET },
    });

    expect(() => buildGuard(SECRET).canActivate(context)).toThrow(
      ForbiddenException,
    );
  });

  it('logs a refusal with method and path only, never the presented header', () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const presentedSecret = 'c'.repeat(SECRET.length);
    const context = buildContext({
      headers: {
        [ORBIVA_ADMIN_SECRET_HEADER]: presentedSecret,
        'x-forwarded-for': '203.0.113.7',
      },
      method: 'POST',
      path: '/orbiva-admin/workspaces',
    });

    expect(() => buildGuard(SECRET).canActivate(context)).toThrow(
      ForbiddenException,
    );
    expect(warn).toHaveBeenCalledTimes(1);

    const loggedText = JSON.stringify(warn.mock.calls);

    expect(loggedText).toContain('POST');
    expect(loggedText).toContain('/orbiva-admin/workspaces');
    expect(loggedText).not.toContain(presentedSecret);
    expect(loggedText).not.toContain('203.0.113.7');

    warn.mockRestore();
  });

  it('does not log an accepted call', () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    buildGuard(SECRET).canActivate(withHeader(SECRET));

    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
