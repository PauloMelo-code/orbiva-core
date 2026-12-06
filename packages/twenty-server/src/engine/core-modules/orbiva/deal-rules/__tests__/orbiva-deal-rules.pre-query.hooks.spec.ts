import { WORKSPACE_QUERY_HOOK_METADATA } from 'src/engine/api/graphql/workspace-query-runner/workspace-query-hook/workspace-query-hook.constants';
import { type WorkspaceAuthContext } from 'src/engine/core-modules/auth/types/workspace-auth-context.type';
import { type OrbivaDealRulesService } from 'src/engine/core-modules/orbiva/deal-rules/orbiva-deal-rules.service';
import {
  OrbivaDealRuleRecordCreateManyPreQueryHook,
  OrbivaDealRuleRecordCreateOnePreQueryHook,
  OrbivaDealRuleRecordUpdateManyPreQueryHook,
  OrbivaDealRuleRecordUpdateOnePreQueryHook,
  OrbivaDealRulesCreateManyPreQueryHook,
  OrbivaDealRulesCreateOnePreQueryHook,
  OrbivaDealRulesDeleteManyPreQueryHook,
  OrbivaDealRulesDeleteOnePreQueryHook,
  OrbivaDealRulesDestroyManyPreQueryHook,
  OrbivaDealRulesDestroyOnePreQueryHook,
  OrbivaDealRulesUpdateManyPreQueryHook,
  OrbivaDealRulesUpdateOnePreQueryHook,
} from 'src/engine/core-modules/orbiva/deal-rules/orbiva-deal-rules.pre-query.hooks';

const WORKSPACE_ID = '7f1c2b4e-3333-4a3b-9c2d-000000000001';
const authContext = {
  workspace: { id: WORKSPACE_ID },
} as WorkspaceAuthContext;

describe('Orbiva deal rules pre-query hooks', () => {
  const dealRules = {
    assertCreate: jest.fn(),
    assertUpdateOne: jest.fn(),
    assertUpdateMany: jest.fn(),
    assertDelete: jest.fn(),
  };
  const service = dealRules as unknown as OrbivaDealRulesService;

  beforeEach(() => jest.clearAllMocks());

  it.each([
    [OrbivaDealRulesCreateOnePreQueryHook, 'opportunity.createOne'],
    [OrbivaDealRulesCreateManyPreQueryHook, 'opportunity.createMany'],
    [OrbivaDealRulesUpdateOnePreQueryHook, 'opportunity.updateOne'],
    [OrbivaDealRulesUpdateManyPreQueryHook, 'opportunity.updateMany'],
    [OrbivaDealRulesDeleteOnePreQueryHook, 'opportunity.deleteOne'],
    [OrbivaDealRulesDeleteManyPreQueryHook, 'opportunity.deleteMany'],
    [OrbivaDealRulesDestroyOnePreQueryHook, 'opportunity.destroyOne'],
    [OrbivaDealRulesDestroyManyPreQueryHook, 'opportunity.destroyMany'],
    [OrbivaDealRuleRecordCreateOnePreQueryHook, 'dealRule.createOne'],
    [OrbivaDealRuleRecordCreateManyPreQueryHook, 'dealRule.createMany'],
    [OrbivaDealRuleRecordUpdateOnePreQueryHook, 'dealRule.updateOne'],
    [OrbivaDealRuleRecordUpdateManyPreQueryHook, 'dealRule.updateMany'],
  ])('%p is registered as a pre-hook on %s', (hook, key) => {
    expect(Reflect.getMetadata(WORKSPACE_QUERY_HOOK_METADATA, hook)).toEqual(
      expect.objectContaining({ key, type: 'PRE_HOOK' }),
    );
  });

  it('createOne checks the single row, with upsert', async () => {
    const payload = { data: { dealStatus: 'WON' }, upsert: true };

    await expect(
      new OrbivaDealRulesCreateOnePreQueryHook(service).execute(
        authContext,
        'opportunity',
        payload,
      ),
    ).resolves.toBe(payload);
    expect(dealRules.assertCreate).toHaveBeenCalledWith(
      authContext,
      'opportunity',
      [payload.data],
      true,
    );
  });

  it('createMany checks every row', async () => {
    const payload = { data: [{ name: 'A' }, { name: 'B' }] };

    await expect(
      new OrbivaDealRulesCreateManyPreQueryHook(service).execute(
        authContext,
        'opportunity',
        payload,
      ),
    ).resolves.toBe(payload);
    expect(dealRules.assertCreate).toHaveBeenCalledWith(
      authContext,
      'opportunity',
      payload.data,
      false,
    );
  });

  it('updateOne checks the target record', async () => {
    const payload = { id: 'record-1', data: { stage: 'NEW' } };

    await expect(
      new OrbivaDealRulesUpdateOnePreQueryHook(service).execute(
        authContext,
        'opportunity',
        payload,
      ),
    ).resolves.toBe(payload);
    expect(dealRules.assertUpdateOne).toHaveBeenCalledWith(
      authContext,
      'opportunity',
      'record-1',
      payload.data,
    );
  });

  it('updateMany checks the filtered records', async () => {
    const payload = { filter: { id: { in: ['record-1'] } }, data: {} };

    await expect(
      new OrbivaDealRulesUpdateManyPreQueryHook(service).execute(
        authContext,
        'opportunity',
        payload,
      ),
    ).resolves.toBe(payload);
    expect(dealRules.assertUpdateMany).toHaveBeenCalledWith(
      authContext,
      'opportunity',
      payload.filter,
      payload.data,
    );
  });

  it.each([
    [OrbivaDealRulesDeleteOnePreQueryHook, false],
    [OrbivaDealRulesDestroyOnePreQueryHook, true],
  ])('%p checks the target record, destroy %p', async (Hook, destroy) => {
    const payload = { id: 'record-1' };

    await expect(
      new Hook(service).execute(authContext, 'opportunity', payload),
    ).resolves.toBe(payload);
    expect(dealRules.assertDelete).toHaveBeenCalledWith(
      authContext,
      'opportunity',
      { id: { eq: 'record-1' } },
      destroy,
    );
  });

  it.each([
    [OrbivaDealRulesDeleteManyPreQueryHook, false],
    [OrbivaDealRulesDestroyManyPreQueryHook, true],
  ])('%p checks the filtered records, destroy %p', async (Hook, destroy) => {
    const payload = { filter: { id: { in: ['record-1'] } } };

    await expect(
      new Hook(service).execute(authContext, 'opportunity', payload),
    ).resolves.toBe(payload);
    expect(dealRules.assertDelete).toHaveBeenCalledWith(
      authContext,
      'opportunity',
      payload.filter,
      destroy,
    );
  });

  it('a rule record hook passes its object name on', async () => {
    const payload = { id: 'rule-1', data: { isActive: false } };

    await new OrbivaDealRuleRecordUpdateOnePreQueryHook(service).execute(
      authContext,
      'dealRule',
      payload,
    );
    expect(dealRules.assertUpdateOne).toHaveBeenCalledWith(
      authContext,
      'dealRule',
      'rule-1',
      payload.data,
    );
  });

  it('propagates a refusal so nothing is written', async () => {
    dealRules.assertUpdateOne.mockRejectedValue(new Error('recusada'));

    await expect(
      new OrbivaDealRulesUpdateOnePreQueryHook(service).execute(
        authContext,
        'opportunity',
        { id: 'record-1', data: {} },
      ),
    ).rejects.toThrow('recusada');
  });
});
