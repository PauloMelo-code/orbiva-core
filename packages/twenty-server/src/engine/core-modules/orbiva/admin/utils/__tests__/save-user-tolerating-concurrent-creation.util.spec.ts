import { QueryFailedError, type QueryRunner } from 'typeorm';

import { saveUserToleratingConcurrentCreation } from 'src/engine/core-modules/orbiva/admin/utils/save-user-tolerating-concurrent-creation.util';
import { type UserEntity } from 'src/engine/core-modules/user/user.entity';

const USER = { id: 'user-id', email: 'ana@acme.com' } as UserEntity;
const uniqueViolation = () =>
  new QueryFailedError(
    'INSERT INTO "core"."user"',
    [],
    Object.assign(new Error('duplicate key value violates unique constraint "UQ_USER_EMAIL"'), {
      code: '23505',
    }),
  );

describe('saveUserToleratingConcurrentCreation', () => {
  const queryRunner = {
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
  };

  it('returns the saved user as created', async () => {
    const findExisting = jest.fn();

    await expect(
      saveUserToleratingConcurrentCreation({
        save: async () => USER,
        findExisting,
      }),
    ).resolves.toEqual({ user: USER, isCreated: true });
    expect(findExisting).not.toHaveBeenCalled();
  });

  it('re-reads the user created by a concurrent request on a unique violation', async () => {
    await expect(
      saveUserToleratingConcurrentCreation({
        save: async () => {
          throw uniqueViolation();
        },
        findExisting: async () => USER,
      }),
    ).resolves.toEqual({ user: USER, isCreated: false });
  });

  it('runs the insert in a savepoint and rolls back only that savepoint', async () => {
    await saveUserToleratingConcurrentCreation({
      save: async () => {
        throw uniqueViolation();
      },
      findExisting: async () => USER,
      queryRunner: queryRunner as unknown as QueryRunner,
    });

    expect(queryRunner.startTransaction).toHaveBeenCalledTimes(1);
    expect(queryRunner.rollbackTransaction).toHaveBeenCalledTimes(1);
    expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
  });

  it.each([{ canImpersonate: true }, { canAccessFullAdminPanel: true }])(
    'refuses a re-read server operator when asked to (%o)',
    async (privileges) => {
      await expect(
        saveUserToleratingConcurrentCreation({
          save: async () => {
            throw uniqueViolation();
          },
          findExisting: async () => ({ ...USER, ...privileges }) as UserEntity,
          refuseServerOperator: true,
        }),
      ).rejects.toMatchObject({ status: 409 });
    },
  );

  it('accepts a re-read server operator when not asked to refuse it', async () => {
    const operator = { ...USER, canImpersonate: true } as UserEntity;

    await expect(
      saveUserToleratingConcurrentCreation({
        save: async () => {
          throw uniqueViolation();
        },
        findExisting: async () => operator,
      }),
    ).resolves.toEqual({ user: operator, isCreated: false });
  });

  it('propagates any other error', async () => {
    const error = new QueryFailedError('INSERT', [], Object.assign(new Error('nope'), { code: '23502' }));
    const findExisting = jest.fn();

    await expect(
      saveUserToleratingConcurrentCreation({
        save: async () => {
          throw error;
        },
        findExisting,
      }),
    ).rejects.toBe(error);
    expect(findExisting).not.toHaveBeenCalled();
  });

  it('propagates the violation when the other row cannot be read', async () => {
    const error = uniqueViolation();

    await expect(
      saveUserToleratingConcurrentCreation({
        save: async () => {
          throw error;
        },
        findExisting: async () => null,
      }),
    ).rejects.toBe(error);
  });
});
