import { type ExecutionContext, ForbiddenException } from '@nestjs/common';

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
});
