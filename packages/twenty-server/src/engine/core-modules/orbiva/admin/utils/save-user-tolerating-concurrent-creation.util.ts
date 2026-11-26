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
}: {
  save: () => Promise<UserEntity>;
  findExisting: () => Promise<UserEntity | null>;
  queryRunner?: QueryRunner;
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

    return { user, isCreated: false };
  }
};
