import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import { isNonEmptyString } from '@sniptt/guards';
import { timingSafeEqual } from 'crypto';
import { type Request } from 'express';

import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';

export const ORBIVA_ADMIN_SECRET_HEADER = 'x-orbiva-admin-secret';

const ORBIVA_ADMIN_SECRET_MIN_LENGTH = 32;

// Fails closed: an unset or short ORBIVA_ADMIN_SECRET refuses every request.
@Injectable()
export class OrbivaAdminSecretGuard implements CanActivate {
  constructor(private readonly twentyConfigService: TwentyConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const configuredSecret = this.twentyConfigService.get(
      'ORBIVA_ADMIN_SECRET',
    );
    const providedSecret = context.switchToHttp().getRequest<Request>()
      .headers[ORBIVA_ADMIN_SECRET_HEADER];

    if (
      !isNonEmptyString(configuredSecret) ||
      configuredSecret.length < ORBIVA_ADMIN_SECRET_MIN_LENGTH ||
      !isNonEmptyString(providedSecret)
    ) {
      throw new ForbiddenException();
    }

    const configuredSecretBuffer = Buffer.from(configuredSecret);
    const providedSecretBuffer = Buffer.from(providedSecret);

    if (
      configuredSecretBuffer.length !== providedSecretBuffer.length ||
      !timingSafeEqual(configuredSecretBuffer, providedSecretBuffer)
    ) {
      throw new ForbiddenException();
    }

    return true;
  }
}
