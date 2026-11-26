import { type AppLocale } from 'twenty-shared/translations';

import { type UserEntity } from 'src/engine/core-modules/user/user.entity';

// Users created by the admin API: e-mail already trusted by the agency, never a server operator.
export const buildOrbivaNewUser = (user: {
  email: string;
  firstName: string;
  lastName: string;
  locale: AppLocale;
}): Partial<UserEntity> => ({
  ...user,
  isEmailVerified: true,
  canImpersonate: false,
  canAccessFullAdminPanel: false,
});
