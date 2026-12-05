import { FieldMetadataType } from 'twenty-shared/types';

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

const SALE = {
  saleDate: '2026-01-10',
  closedAmount: { amountMicros: 150_000_000, currencyCode: 'BRL' },
  paymentMethod: 'PIX',
  leadSource: 'WHATSAPP',
};

const mapsOf = (entities: { id: string }[]) => ({
  byUniversalIdentifier: Object.fromEntries(entities.map((e) => [e.id, e])),
  universalIdentifierById: Object.fromEntries(
    entities.map((e) => [e.id, e.id]),
  ),
});

const field = (name: string, type: FieldMetadataType) => ({
  id: `field-${name}`,
  name,
  type,
});

const buildCache = (fieldNames: [string, FieldMetadataType][]) => {
  const fields = fieldNames.map(([name, type]) => field(name, type));

  return {
    objectIdByName: { opportunity: 'object-opportunity' },
    flatObjectMetadataMaps: mapsOf([
      {
        id: 'object-opportunity',
        fieldIds: fields.map((f) => f.id),
      } as { id: string },
    ]),
    flatFieldMetadataMaps: mapsOf(fields),
  };
};

const WITH_APP: [string, FieldMetadataType][] = [
  ['name', FieldMetadataType.TEXT],
  ['stage', FieldMetadataType.SELECT],
  ['opticalStage', FieldMetadataType.SELECT],
  ['nextStage', FieldMetadataType.TEXT],
  ['dealStatus', FieldMetadataType.SELECT],
];

describe('OrbivaDealRulesService', () => {
  const queryBuilder = { getMany: jest.fn() };
  const opportunityRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(() => queryBuilder),
  };
  const lostReasonRepository = { find: jest.fn() };
  const workspaceOrmManager = {
    executeInWorkspaceContext: jest.fn((fn: () => unknown) => fn()),
    getRepositoryWithoutPermissionChecks: jest.fn((name: string) =>
      name === 'opportunity' ? opportunityRepository : lostReasonRepository,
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

  beforeEach(() => {
    jest.clearAllMocks();
    workspaceCacheService.getOrRecompute.mockResolvedValue(
      buildCache(WITH_APP),
    );
    opportunityRepository.find.mockResolvedValue([]);
    opportunityRepository.findOne.mockResolvedValue(null);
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
      buildCache(WITH_APP.filter(([name]) => name !== 'dealStatus')),
    );

    await service.assertCreate(WORKSPACE_ID, [{ dealStatus: 'LOST' }], false);

    expect(
      workspaceOrmManager.executeInWorkspaceContext,
    ).not.toHaveBeenCalled();
  });

  it('refuses with a Portuguese message naming the rule, as invalid data', async () => {
    const error = await refusalOf(
      service.assertCreate(WORKSPACE_ID, [{ dealStatus: 'LOST' }], false),
    );

    expect(error.code).toBe(CommonQueryRunnerExceptionCode.INVALID_ARGS_DATA);
    expect(error.message).toBe(
      'Operação recusada pelas regras de negócio. T01: para marcar o negócio como perdido, escolha um motivo de perda ativo.',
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
    await service.assertCreate(
      WORKSPACE_ID,
      [
        {
          dealStatus: 'LOST',
          lostReason: { connect: { where: { id: ACTIVE_REASON } } },
        },
      ],
      false,
    );

    expect(lostReasonRepository.find).toHaveBeenCalledWith({
      where: { id: expect.anything(), isActive: true },
    });
  });

  it('refuses the whole batch when one row breaks a rule', async () => {
    const error = await refusalOf(
      service.assertCreate(
        WORKSPACE_ID,
        [{ dealStatus: 'WON', ...SALE }, { dealStatus: 'WON' }],
        false,
      ),
    );

    expect(error.message).toContain('Linha 2: T20');
    expect(error.message).not.toContain('Linha 1');
  });

  it('applies T04 to an upsert row that hits a closed record', async () => {
    opportunityRepository.find.mockResolvedValue([
      { id: OPPORTUNITY_ID, dealStatus: 'WON', stage: 'CUSTOMER', ...SALE },
    ]);

    const error = await refusalOf(
      service.assertCreate(
        WORKSPACE_ID,
        [{ id: OPPORTUNITY_ID, stage: 'NEW' }],
        true,
      ),
    );

    expect(error.message).toContain('negócio. T04');
  });

  it('does not look up existing records for a plain create', async () => {
    await service.assertCreate(WORKSPACE_ID, [{ id: OPPORTUNITY_ID }], false);

    expect(opportunityRepository.find).not.toHaveBeenCalled();
  });

  it('evaluates updateOne on the merged record', async () => {
    opportunityRepository.findOne.mockResolvedValue({
      id: OPPORTUNITY_ID,
      dealStatus: 'OPEN',
      ...SALE,
      closedAmount: { amountMicros: 0, currencyCode: 'BRL' },
    });

    await service.assertUpdateOne(WORKSPACE_ID, OPPORTUNITY_ID, {
      dealStatus: 'WON',
      closedAmount: { amountMicros: 1_000_000, currencyCode: undefined },
    });

    const error = await refusalOf(
      service.assertUpdateOne(WORKSPACE_ID, OPPORTUNITY_ID, {
        dealStatus: 'WON',
      }),
    );

    expect(error.message).toBe(
      'Operação recusada pelas regras de negócio. T20: para marcar o negócio como ganho, preencha: valor fechado maior que zero.',
    );
  });

  it('lets the query runner report a missing record', async () => {
    await service.assertUpdateOne(WORKSPACE_ID, OPPORTUNITY_ID, {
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
      'Operação recusada pelas regras de negócio. Venda B: T04: este negócio já foi encerrado como perdido; a situação e a etapa não podem mais mudar. Reabrir um negócio ainda não é permitido.',
    );
  });

  it('lists at most three refusals', async () => {
    const error = await refusalOf(
      service.assertCreate(
        WORKSPACE_ID,
        Array.from({ length: 5 }, () => ({ dealStatus: 'LOST' })),
        false,
      ),
    );

    expect(error.message).toContain('Linha 3');
    expect(error.message).not.toContain('Linha 4');
    expect(error.message).toMatch(/\(e mais 2\)$/);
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

  it('maps a nested disconnect to a null lost reason', () => {
    expect(
      mergeDealRecord(
        { lostReasonId: ACTIVE_REASON },
        { lostReason: { disconnect: true } },
      ),
    ).toEqual({ lostReasonId: null });
  });
});

describe('todayInSaoPaulo', () => {
  it('uses the Sao Paulo calendar day, not UTC', () => {
    expect(todayInSaoPaulo(new Date('2026-12-06T02:30:00Z'))).toBe(
      '2026-12-05',
    );
  });
});
