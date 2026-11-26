import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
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
  private readonly logger = new Logger(OrbivaAdminSecretGuard.name);

  constructor(private readonly twentyConfigService: TwentyConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    if (!this.isSecretAccepted(request.headers[ORBIVA_ADMIN_SECRET_HEADER])) {
      // request.path excludes the query string, which may carry a misplaced secret.
      this.logger.warn(
        `refused orbiva-admin call ${request.method} ${request.path}`,
      );
      throw new ForbiddenException();
    }

    return true;
  }

  private isSecretAccepted(
    providedSecret: string | string[] | undefined,
  ): boolean {
    const configuredSecret = this.twentyConfigService.get(
      'ORBIVA_ADMIN_SECRET',
    );

    if (
      !isNonEmptyString(configuredSecret) ||
      configuredSecret.length < ORBIVA_ADMIN_SECRET_MIN_LENGTH ||
      !isNonEmptyString(providedSecret)
    ) {
      return false;
    }

    const configuredSecretBuffer = Buffer.from(configuredSecret);
    const providedSecretBuffer = Buffer.from(providedSecret);

    return (
      configuredSecretBuffer.length === providedSecretBuffer.length &&
      timingSafeEqual(configuredSecretBuffer, providedSecretBuffer)
    );
  }
}
