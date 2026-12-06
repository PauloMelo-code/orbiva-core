import {
  ACTIVE_REASON,
  API_KEY_AUTH,
  APPLICATION_AUTH,
  buildCache,
  USER_AUTH,
  WITH_APP,
  WORKSPACE_ID,
} from 'src/engine/core-modules/orbiva/deal-rules/__tests__/orbiva-deal-rules.service.fixtures';
import { type WorkspaceAuthContext } from 'src/engine/core-modules/auth/types/workspace-auth-context.type';
import {
  callerRoleLabelsOf,
  isOpenFutureTask,
  mergeDealRecord,
  todayInSaoPaulo,
  workspaceRoleLabelsOf,
} from 'src/engine/core-modules/orbiva/deal-rules/orbiva-deal-rules.utils';
import { type FlatRoleMaps } from 'src/engine/metadata-modules/flat-role/types/flat-role-maps.type';

describe('mergeDealRecord', () => {
  it('keeps composite parts that were not sent', () => {
    expect(
      mergeDealRecord(
        { closedAmount: { amountMicros: 5, currencyCode: 'BRL' } },
        { closedAmount: { amountMicros: 7, currencyCode: undefined } },
      ),
    ).toEqual({ closedAmount: { amountMicros: 7, currencyCode: 'BRL' } });
  });

  it('maps a nested disconnect to a null relation id', () => {
    expect(
      mergeDealRecord(
        { lostReasonId: ACTIVE_REASON },
        { lostReason: { disconnect: true } },
      ),
    ).toEqual({ lostReasonId: null });
  });

  it('maps a nested connect of any relation to its id', () => {
    expect(
      mergeDealRecord(null, { company: { connect: { where: { id: 'c1' } } } }),
    ).toEqual({ companyId: 'c1' });
  });
});

describe('todayInSaoPaulo', () => {
  it('uses the Sao Paulo calendar day, not UTC', () => {
    expect(todayInSaoPaulo(new Date('2026-12-06T02:30:00Z'))).toBe(
      '2026-12-05',
    );
  });
});

describe('caller roles', () => {
  const cache = buildCache(WITH_APP) as unknown as Parameters<
    typeof callerRoleLabelsOf
  >[1];

  it.each([
    ['a signed-in user: the roles of the userWorkspace', USER_AUTH, ['Vendedor']],
    ['an API key: the role of the key', API_KEY_AUTH, ['Gestor']],
    ['an application: none', APPLICATION_AUTH, []],
    [
      'the system: none',
      { type: 'system', workspace: { id: WORKSPACE_ID } },
      [],
    ],
    [
      'a user without a role target: none',
      { ...USER_AUTH, userWorkspaceId: 'other' },
      [],
    ],
  ])('%s', (_label, authContext, expected) => {
    expect(
      callerRoleLabelsOf(authContext as WorkspaceAuthContext, cache),
    ).toEqual(expected);
  });

  it('lists every workspace role label in lower case', () => {
    expect(workspaceRoleLabelsOf(cache.flatRoleMaps as FlatRoleMaps)).toEqual(
      new Set(['vendedor', 'gestor']),
    );
  });
});

describe('isOpenFutureTask', () => {
  const now = new Date('2026-12-05T12:00:00Z');
  const open = { status: 'TODO', dueAt: '2026-12-06T09:00:00Z', deletedAt: null };

  it.each([
    ['open and due later', open, true],
    ['due later as a Date', { ...open, dueAt: new Date('2026-12-05T12:01:00Z') }, true],
    ['without a status', { ...open, status: null }, true],
    ['done', { ...open, status: 'DONE' }, false],
    ['due now', { ...open, dueAt: now.toISOString() }, false],
    ['overdue', { ...open, dueAt: '2026-12-04T09:00:00Z' }, false],
    ['without a due date', { ...open, dueAt: null }, false],
    ['deleted', { ...open, deletedAt: '2026-12-05T10:00:00Z' }, false],
    ['missing', null, false],
  ])('%s is %p', (_label, task, expected) => {
    expect(isOpenFutureTask(task, now)).toBe(expected);
  });
});
