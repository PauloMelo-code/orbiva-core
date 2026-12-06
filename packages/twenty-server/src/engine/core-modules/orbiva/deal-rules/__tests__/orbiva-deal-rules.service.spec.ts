import { Logger } from '@nestjs/common';

import { FieldMetadataType, RelationType } from 'twenty-shared/types';

import {
  CommonQueryRunnerException,
  CommonQueryRunnerExceptionCode,
} from 'src/engine/api/common/common-query-runners/errors/common-query-runner.exception';
import {
  mergeDealRecord,
  OrbivaDealRulesService,
  todayInSaoPaulo,
} from 'src/engine/core-modules/orbiva/deal-rules/orbiva-deal-rules.service';
import { type WorkspaceOrmManager } from 'src/engine/twenty-orm/workspace-orm.manager';
import { type WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

const applyFilterToBuilder = jest.fn();

jest.mock(
  'src/engine/api/common/common-query-parsers/common-query.parser',
  () => ({
    CommonQueryParser: jest.fn().mockImplementation(() => ({
      applyFilterToBuilder,
    })),
  }),
);

const WORKSPACE_ID = '7f1c2b4e-2222-4a3b-9c2d-000000000001';
const OPPORTUNITY_ID = 'a1a1a1a1-0000-4000-8000-000000000001';
const ACTIVE_REASON = 'b0f6a1c2-0000-4000-8000-000000000001';
const REFUSED = 'Operação recusada pelas regras de negócio.';

const SALE = {
  saleDate: '2026-01-10',
  closedAmount: { amountMicros: 150_000_000, currencyCode: 'BRL' },
  paymentMethod: 'PIX',
  leadSource: 'WHATSAPP',
};

const X01 = {
  name: 'X01',
  kind: 'REQUIRE',
  whenField: 'stage',
  whenValues: 'PROPOSAL',
  ruleFields: 'amount:positive',
  message: 'proposta precisa de valor.',
};

const mapsOf = (entities: { id: string }[]) => ({
  byUniversalIdentifier: Object.fromEntries(entities.map((e) => [e.id, e])),
  universalIdentifierById: Object.fromEntries(
    entities.map((e) => [e.id, e.id]),
  ),
});

// [name, type, many-to-one relation target]
type FieldSpec = [string, FieldMetadataType, string?];

const OPPORTUNITY_FIELDS: FieldSpec[] = [
  ['name', FieldMetadataType.TEXT],
  ['stage', FieldMetadataType.SELECT],
  ['opticalStage', FieldMetadataType.SELECT],
  ['nextStage', FieldMetadataType.TEXT],
  ['dealStatus', FieldMetadataType.SELECT],
  ['amount', FieldMetadataType.CURRENCY],
  ['saleDate', FieldMetadataType.DATE],
  ['closedAmount', FieldMetadataType.CURRENCY],
  ['paymentMethod', FieldMetadataType.SELECT],
  ['leadSource', FieldMetadataType.SELECT],
  ['lostReason', FieldMetadataType.RELATION, 'lostReason'],
];

// Fields get their name as label, except lostReason.
const buildCache = (objects: Record<string, FieldSpec[]>) => {
  const fields = Object.entries(objects).flatMap(([objectName, specs]) =>
    specs.map(([name, type, target]) => ({
      id: `field-${objectName}-${name}`,
      name,
      label: name === 'lostReason' ? 'Motivo de perda' : name,
      type,
      settings: target ? { relationType: RelationType.MANY_TO_ONE } : null,
      relationTargetObjectMetadataId: target ? `object-${target}` : null,
    })),
  );

  return {
    objectIdByName: Object.fromEntries(
      Object.keys(objects).map((name) => [name, `object-${name}`]),
    ),
    flatObjectMetadataMaps: mapsOf(
      Object.keys(objects).map((name) => ({
        id: `object-${name}`,
        nameSingular: name,
        fieldIds: fields
          .filter((f) => f.id.startsWith(`field-${name}-`))
          .map((f) => f.id),
      })),
    ),
    flatFieldMetadataMaps: mapsOf(fields),
  };
};

const WITH_APP: Record<string, FieldSpec[]> = {
  opportunity: OPPORTUNITY_FIELDS,
  lostReason: [
    ['name', FieldMetadataType.TEXT],
    ['isActive', FieldMetadataType.BOOLEAN],
  ],
  dealRule: [['name', FieldMetadataType.TEXT]],
};

describe('OrbivaDealRulesService', () => {
  const queryBuilder = { getMany: jest.fn() };
  const opportunityRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(() => queryBuilder),
  };
  const lostReasonRepository = { find: jest.fn() };
  const dealRuleRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(() => queryBuilder),
  };
  const repositories: Record<string, unknown> = {
    opportunity: opportunityRepository,
    lostReason: lostReasonRepository,
    dealRule: dealRuleRepository,
  };
  const workspaceOrmManager = {
    executeInWorkspaceContext: jest.fn((fn: () => unknown) => fn()),
    getRepositoryWithoutPermissionChecks: jest.fn(
      (name: string) => repositories[name],
    ),
  };
  const workspaceCacheService = { getOrRecompute: jest.fn() };
  const service = new OrbivaDealRulesService(
    workspaceOrmManager as unknown as WorkspaceOrmManager,
    workspaceCacheService as unknown as WorkspaceCacheService,
  );

  const refusalOf = async (promise: Promise<void>) => {
    const error = await promise.then(
      () => undefined,
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(CommonQueryRunnerException);

    return error as CommonQueryRunnerException;
  };

  const createDeals = (rows: Record<string, unknown>[], upsert = false) =>
    service.assertCreate(WORKSPACE_ID, 'opportunity', rows, upsert);

  beforeEach(() => {
    jest.clearAllMocks();
    workspaceCacheService.getOrRecompute.mockResolvedValue(
      buildCache(WITH_APP),
    );
    opportunityRepository.find.mockResolvedValue([]);
    opportunityRepository.findOne.mockResolvedValue(null);
    dealRuleRepository.find.mockResolvedValue([]);
    dealRuleRepository.findOne.mockResolvedValue(null);
    queryBuilder.getMany.mockResolvedValue([]);
    lostReasonRepository.find.mockImplementation(
      async ({ where }: { where: { id: { value: string[] } } }) =>
        where.id.value
          .filter((id) => id === ACTIVE_REASON)
          .map((id) => ({ id })),
    );
  });

  it('is a no-op in a workspace without the deal status field', async () => {
    workspaceCacheService.getOrRecompute.mockResolvedValue(
      buildCache({
        opportunity: OPPORTUNITY_FIELDS.filter(
          ([name]) => name !== 'dealStatus',
        ),
      }),
    );

    await createDeals([{ dealStatus: 'LOST' }]);
    await service.assertCreate(WORKSPACE_ID, 'dealRule', [{}], false);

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

    await service.assertUpdateOne(WORKSPACE_ID, 'opportunity', OPPORTUNITY_ID, {
      dealStatus: 'WON',
      closedAmount: { amountMicros: 1_000_000, currencyCode: undefined },
    });

    const error = await refusalOf(
      service.assertUpdateOne(WORKSPACE_ID, 'opportunity', OPPORTUNITY_ID, {
        dealStatus: 'WON',
      }),
    );

    expect(error.message).toMatch(
      /^Operação recusada pelas regras de negócio\. T20: .* Falta: closedAmount\.$/,
    );
  });

  it('lets the query runner report a missing record', async () => {
    await service.assertUpdateOne(WORKSPACE_ID, 'opportunity', OPPORTUNITY_ID, {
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
        WORKSPACE_ID,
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
          WORKSPACE_ID,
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
        WORKSPACE_ID,
        'dealRule',
        [X01, { name: 'T01', isActive: false }],
        false,
      );
      expect(dealRuleRepository.find).not.toHaveBeenCalled();
    });

    it('validates updateOne on the stored rule merged with the change', async () => {
      dealRuleRepository.findOne.mockResolvedValue({ id: 'rule-1', ...X01 });

      await service.assertUpdateOne(WORKSPACE_ID, 'dealRule', 'rule-1', {
        message: 'outra mensagem.',
      });

      const error = await refusalOf(
        service.assertUpdateOne(WORKSPACE_ID, 'dealRule', 'rule-1', {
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
          WORKSPACE_ID,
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
