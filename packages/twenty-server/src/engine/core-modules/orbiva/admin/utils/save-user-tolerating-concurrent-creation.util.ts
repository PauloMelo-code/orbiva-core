import { ConflictException } from '@nestjs/common';

import { isDefined } from 'twenty-shared/utils';
import { type QueryRunner } from 'typeorm';

import { type UserEntity } from 'src/engine/core-modules/user/user.entity';
import { isUniqueViolationError } from 'src/engine/workspace-query-executor/utils/is-unique-violation-error.util';

// Two concurrent requests may create the same user: the one that hits the unique e-mail index
// re-reads the other's row. Inside a transaction the insert runs in a savepoint, so the
// transaction stays usable after the violation.
export const saveUserToleratingConcurrentCreation = async ({
  save,
  findExisting,
  queryRunner,
  refuseServerOperator = false,
}: {
  save: () => Promise<UserEntity>;
  findExisting: () => Promise<UserEntity | null>;
  queryRunner?: QueryRunner;
  refuseServerOperator?: boolean;
}): Promise<{ user: UserEntity; isCreated: boolean }> => {
  await queryRunner?.startTransaction();

  try {
    const user = await save();

    await queryRunner?.commitTransaction();

    return { user, isCreated: true };
  } catch (error) {
    await queryRunner?.rollbackTransaction();

    if (!isUniqueViolationError(error)) {
      throw error;
    }

    const user = await findExisting();

    if (!isDefined(user)) {
      throw error;
    }

    // The row that won the race was not screened by the caller's earlier lookup.
    if (
      refuseServerOperator &&
      (user.canImpersonate || user.canAccessFullAdminPanel)
    ) {
      throw new ConflictException(
        'A server operator cannot be made the owner of a client workspace',
      );
    }

    return { user, isCreated: false };
  }
};
