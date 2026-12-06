import { Logger } from '@nestjs/common';

import { CommonQueryRunnerExceptionCode } from 'src/engine/api/common/common-query-runners/errors/common-query-runner.exception';
import {
  ACTIVE_REASON,
  buildCache,
  createServiceHarness,
  OPPORTUNITY_FIELDS,
  OPPORTUNITY_ID,
  refusalOf,
  REFUSED,
  SALE,
  USER_AUTH,
  WITH_APP,
  WORKSPACE_ID,
  X01,
} from 'src/engine/core-modules/orbiva/deal-rules/__tests__/orbiva-deal-rules.service.fixtures';

const applyFilterToBuilder = jest.fn();

jest.mock(
  'src/engine/api/common/common-query-parsers/common-query.parser',
  () => ({
    CommonQueryParser: jest.fn().mockImplementation(() => ({
      applyFilterToBuilder,
    })),
  }),
);

describe('OrbivaDealRulesService', () => {
  const {
    service,
    reset,
    queryBuilder,
    opportunityRepository,
    lostReasonRepository,
    dealRuleRepository,
    workspaceOrmManager,
    workspaceCacheService,
  } = createServiceHarness();

  const createDeals = (rows: Record<string, unknown>[], upsert = false) =>
    service.assertCreate(USER_AUTH, 'opportunity', rows, upsert);

  beforeEach(reset);

  it('is a no-op in a workspace without the deal status field', async () => {
    workspaceCacheService.getOrRecompute.mockResolvedValue(
      buildCache({
        opportunity: OPPORTUNITY_FIELDS.filter(
          ([name]) => name !== 'dealStatus',
        ),
      }),
    );

    await createDeals([{ dealStatus: 'LOST' }]);
    await service.assertCreate(USER_AUTH, 'dealRule', [{}], false);

    expect(
      workspaceOrmManager.executeInWorkspaceContext,
    ).not.toHaveBeenCalled();
  });

  it('refuses with a Portuguese message naming the rule, as invalid data', async () => {
    const error = await refusalOf(createDeals([{ dealStatus: 'LOST' }]));

    expect(error.code).toBe(CommonQueryRunnerExceptionCode.INVALID_ARGS_DATA);
    expect(error.message).toBe(
      `${REFUSED} T01: para marcar o negócio como perdido, escolha um motivo de perda ativo. Falta: Motivo de perda.`,
    );
    expect(error.userFriendlyMessage).toEqual({
      id: 'orbiva.dealRules.refused',
      message: '{text}',
      values: { text: error.message },
    });
    expect(workspaceOrmManager.executeInWorkspaceContext).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ workspace: { id: WORKSPACE_ID } }),
    );
  });

  it('accepts LOST with an active reason given as a nested connect', async () => {
    await createDeals([
      {
        dealStatus: 'LOST',
        lostReason: { connect: { where: { id: ACTIVE_REASON } } },
      },
    ]);

    expect(lostReasonRepository.find).toHaveBeenCalledWith({
      where: { id: expect.anything(), isActive: true },
    });
  });

  it('does not look up lost reasons when no rule needs them', async () => {
    await createDeals([{ dealStatus: 'OPEN', lostReasonId: ACTIVE_REASON }]);

    expect(lostReasonRepository.find).not.toHaveBeenCalled();
  });

  it('refuses the whole batch when one row breaks a rule', async () => {
    const error = await refusalOf(
      createDeals([{ dealStatus: 'WON', ...SALE }, { dealStatus: 'WON' }]),
    );

    expect(error.message).toContain('Linha 2: T20');
    expect(error.message).not.toContain('Linha 1');
  });

  it('applies T04 to an upsert row that hits a closed record', async () => {
    opportunityRepository.find.mockResolvedValue([
      { id: OPPORTUNITY_ID, dealStatus: 'WON', stage: 'CUSTOMER', ...SALE },
    ]);

    const error = await refusalOf(
      createDeals([{ id: OPPORTUNITY_ID, stage: 'NEW' }], true),
    );

    expect(error.message).toContain('negócio. T04');
  });

  it('does not look up existing records for a plain create', async () => {
    await createDeals([{ id: OPPORTUNITY_ID }]);

    expect(opportunityRepository.find).not.toHaveBeenCalled();
  });

  it('evaluates updateOne on the merged record', async () => {
    opportunityRepository.findOne.mockResolvedValue({
      id: OPPORTUNITY_ID,
      dealStatus: 'OPEN',
      ...SALE,
      closedAmount: { amountMicros: 0, currencyCode: 'BRL' },
    });

    await service.assertUpdateOne(USER_AUTH, 'opportunity', OPPORTUNITY_ID, {
      dealStatus: 'WON',
      closedAmount: { amountMicros: 1_000_000, currencyCode: undefined },
    });

    const error = await refusalOf(
      service.assertUpdateOne(USER_AUTH, 'opportunity', OPPORTUNITY_ID, {
        dealStatus: 'WON',
      }),
    );

    expect(error.message).toMatch(
      /^Operação recusada pelas regras de negócio\. T20: .* Falta: closedAmount\.$/,
    );
  });

  it('lets the query runner report a missing record', async () => {
    await service.assertUpdateOne(USER_AUTH, 'opportunity', OPPORTUNITY_ID, {
      dealStatus: 'LOST',
    });
  });

  it('resolves the updateMany filter and names the refused records', async () => {
    queryBuilder.getMany.mockResolvedValue([
      { id: OPPORTUNITY_ID, name: 'Venda A', dealStatus: 'OPEN' },
      {
        id: 'other',
        name: 'Venda B',
        dealStatus: 'LOST',
        lostReasonId: ACTIVE_REASON,
      },
    ]);

    const error = await refusalOf(
      service.assertUpdateMany(
        USER_AUTH,
        'opportunity',
        { id: { in: [OPPORTUNITY_ID, 'other'] } },
        { name: 'Renomeada', opticalStage: 'QUOTE' },
      ),
    );

    expect(applyFilterToBuilder).toHaveBeenCalledWith({
      queryBuilder,
      objectNameSingular: 'opportunity',
      recordFilter: { id: { in: [OPPORTUNITY_ID, 'other'] } },
    });
    expect(error.message).toBe(
      `${REFUSED} Venda B: T04: este negócio já foi encerrado como ganho ou perdido; a situação e a etapa não podem mais mudar. Reabrir um negócio ainda não é permitido.`,
    );
  });

  it('lists at most three refusals', async () => {
    const error = await refusalOf(
      createDeals(Array.from({ length: 5 }, () => ({ dealStatus: 'LOST' }))),
    );

    expect(error.message).toContain('Linha 3');
    expect(error.message).not.toContain('Linha 4');
    expect(error.message).toMatch(/\(e mais 2\)$/);
  });

  describe('rules from the workspace records', () => {
    it('loads the rule records once per write', async () => {
      await createDeals([{ name: 'A' }, { name: 'B' }]);

      expect(dealRuleRepository.find).toHaveBeenCalledTimes(1);
    });

    it('uses the defaults only when the workspace has no dealRule object', async () => {
      const { dealRule: _dealRule, ...withoutRules } = WITH_APP;

      workspaceCacheService.getOrRecompute.mockResolvedValue(
        buildCache(withoutRules),
      );

      await refusalOf(createDeals([{ dealStatus: 'LOST' }]));
      expect(dealRuleRepository.find).not.toHaveBeenCalled();
    });

    it('an inactive T01 record accepts LOST without a reason', async () => {
      dealRuleRepository.find.mockResolvedValue([
        { name: 'T01', isActive: false },
      ]);

      await createDeals([{ dealStatus: 'LOST' }]);
      expect(lostReasonRepository.find).not.toHaveBeenCalled();
    });

    it('applies an extra rule', async () => {
      dealRuleRepository.find.mockResolvedValue([{ ...X01, isActive: true }]);

      const error = await refusalOf(createDeals([{ stage: 'PROPOSAL' }]));

      expect(error.message).toBe(
        `${REFUSED} X01: proposta precisa de valor. Falta: amount.`,
      );
      await createDeals([
        { stage: 'PROPOSAL', amount: { amountMicros: 5_000_000 } },
      ]);
    });

    it('skips a malformed record with a warning and keeps the writes going', async () => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();

      dealRuleRepository.find.mockResolvedValue([
        { ...X01, ruleFields: 'amount:huge' },
      ]);

      await createDeals([{ stage: 'PROPOSAL' }]);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(`"X01" of workspace ${WORKSPACE_ID}`),
      );
      warn.mockRestore();
    });
  });

  describe('validation of rule records when saved', () => {
    it('refuses a malformed rule with the same exception and a Portuguese reason', async () => {
      const error = await refusalOf(
        service.assertCreate(
          USER_AUTH,
          'dealRule',
          [{ ...X01, ruleFields: 'amount, foo' }],
          false,
        ),
      );

      expect(error.code).toBe(CommonQueryRunnerExceptionCode.INVALID_ARGS_DATA);
      expect(error.message).toBe(
        'Regra de negócio inválida. X01: "Campos": o campo "foo" não existe no negócio ou não pode ser usado em regras.',
      );
    });

    it('accepts a valid rule, and an inactive record without the other fields', async () => {
      await service.assertCreate(
        USER_AUTH,
        'dealRule',
        [X01, { name: 'T01', isActive: false }],
        false,
      );
      expect(dealRuleRepository.find).not.toHaveBeenCalled();
    });

    it('validates updateOne on the stored rule merged with the change', async () => {
      dealRuleRepository.findOne.mockResolvedValue({ id: 'rule-1', ...X01 });

      await service.assertUpdateOne(USER_AUTH, 'dealRule', 'rule-1', {
        message: 'outra mensagem.',
      });

      const error = await refusalOf(
        service.assertUpdateOne(USER_AUTH, 'dealRule', 'rule-1', {
          ruleFields: '@stages',
        }),
      );

      expect(error.message).toBe(
        'Regra de negócio inválida. X01: @stages só vale em Congelar campos.',
      );
    });

    it('validates updateMany on every matched rule, through the dealRule filter', async () => {
      queryBuilder.getMany.mockResolvedValue([
        { id: 'rule-1', ...X01 },
        { id: 'rule-2', ...X01, name: 'X02' },
      ]);

      const error = await refusalOf(
        service.assertUpdateMany(
          USER_AUTH,
          'dealRule',
          { id: { in: ['rule-1', 'rule-2'] } },
          { kind: 'BLOCK' },
        ),
      );

      expect(dealRuleRepository.createQueryBuilder).toHaveBeenCalledWith(
        'dealRule',
      );
      expect(applyFilterToBuilder).toHaveBeenCalledWith(
        expect.objectContaining({ objectNameSingular: 'dealRule' }),
      );
      expect(error.message).toMatch(
        /^Regra de negócio inválida\. X01: escolha o tipo.* X02: escolha o tipo/,
      );
    });
  });
});
