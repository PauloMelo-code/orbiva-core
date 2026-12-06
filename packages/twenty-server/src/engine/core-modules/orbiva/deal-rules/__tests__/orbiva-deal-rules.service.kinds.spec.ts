import { In } from 'typeorm';

import {
  API_KEY_AUTH,
  APPLICATION_AUTH,
  createServiceHarness,
  OPPORTUNITY_ID,
  refusalOf,
  REFUSED,
  SALE,
  USER_AUTH,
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

const T21 = `T21: uma venda registrada não pode ser excluída.`;

const T01_EXEMPTING_MANAGERS = {
  name: 'T01',
  kind: 'REQUIRE',
  whenField: 'dealStatus',
  whenValues: 'LOST',
  ruleFields: 'lostReason:activeRecord',
  exceptRoles: ' gestor , Dono',
  message: 'escolha um motivo.',
};

const X02 = {
  name: 'X02',
  kind: 'TRANSITION',
  whenField: 'stage',
  whenValues: 'NEW',
  allowedValues: 'SCREENING',
  message: 'de Novo só se vai para Triagem.',
};

const X03 = {
  name: 'X03',
  kind: 'REQUIRE',
  whenField: 'stage',
  whenValues: 'MEETING',
  ruleFields: '@futureTask',
  message: 'agende o próximo passo.',
};

describe('OrbivaDealRulesService, kinds and exemptions', () => {
  const {
    service,
    reset,
    queryBuilder,
    opportunityRepository,
    lostReasonRepository,
    dealRuleRepository,
    taskTargetRepository,
    workspaceCacheService,
  } = createServiceHarness();

  const deleteDeals = (destroy = false, auth = USER_AUTH) =>
    service.assertDelete(
      auth,
      'opportunity',
      { id: { eq: OPPORTUNITY_ID } },
      destroy,
    );
  const roleLookups = () =>
    workspaceCacheService.getOrRecompute.mock.calls.filter(([, keys]) =>
      (keys as string[]).includes('userWorkspaceRoleMap'),
    ).length;

  beforeEach(reset);

  describe('BLOCK_DELETE, built-in T21', () => {
    it('refuses deleting a won deal, naming it', async () => {
      queryBuilder.getMany.mockResolvedValue([
        { id: OPPORTUNITY_ID, name: 'Venda A', dealStatus: 'WON' },
      ]);

      const error = await refusalOf(deleteDeals());

      expect(error.message).toBe(`${REFUSED} Venda A: ${T21}`);
      expect(applyFilterToBuilder).toHaveBeenCalledWith(
        expect.objectContaining({
          objectNameSingular: 'opportunity',
          recordFilter: { id: { eq: OPPORTUNITY_ID } },
        }),
      );
      expect(queryBuilder.withDeleted).not.toHaveBeenCalled();
    });

    it('a destroy also reads soft-deleted records', async () => {
      queryBuilder.getMany.mockResolvedValue([
        { id: OPPORTUNITY_ID, name: 'Venda A', dealStatus: 'WON' },
      ]);

      await refusalOf(deleteDeals(true));
      expect(queryBuilder.withDeleted).toHaveBeenCalled();
    });

    it('accepts deleting an open deal, and ignores the write rules', async () => {
      queryBuilder.getMany.mockResolvedValue([
        { id: OPPORTUNITY_ID, dealStatus: 'OPEN' },
        { id: 'lost', dealStatus: 'LOST', lostReasonId: null },
      ]);

      await deleteDeals();
      expect(lostReasonRepository.find).not.toHaveBeenCalled();
    });

    it('never refuses a write', async () => {
      opportunityRepository.findOne.mockResolvedValue({
        id: OPPORTUNITY_ID,
        dealStatus: 'WON',
        ...SALE,
      });

      await service.assertUpdateOne(USER_AUTH, 'opportunity', OPPORTUNITY_ID, {
        name: 'Renomeada',
      });
    });

    it('an inactive T21 record allows the delete', async () => {
      dealRuleRepository.find.mockResolvedValue([
        { name: 'T21', isActive: false },
      ]);
      queryBuilder.getMany.mockResolvedValue([
        { id: OPPORTUNITY_ID, dealStatus: 'WON' },
      ]);

      await deleteDeals();
    });
  });

  describe('exceptRoles', () => {
    beforeEach(() =>
      dealRuleRepository.find.mockResolvedValue([T01_EXEMPTING_MANAGERS]),
    );

    it('does not bind a caller whose role is listed, matched case-insensitively', async () => {
      await service.assertCreate(
        API_KEY_AUTH,
        'opportunity',
        [{ dealStatus: 'LOST' }, { dealStatus: 'LOST' }],
        false,
      );
      expect(roleLookups()).toBe(1);
      expect(lostReasonRepository.find).not.toHaveBeenCalled();
    });

    it('binds a user with another role and an application', async () => {
      for (const auth of [USER_AUTH, APPLICATION_AUTH]) {
        const error = await refusalOf(
          service.assertCreate(auth, 'opportunity', [{ dealStatus: 'LOST' }], false),
        );

        expect(error.message).toMatch(/^Operação recusada .* T01: escolha um motivo\./);
      }
    });

    it('does not read the caller roles when no rule exempts anyone', async () => {
      dealRuleRepository.find.mockResolvedValue([]);

      await refusalOf(
        service.assertCreate(API_KEY_AUTH, 'opportunity', [{ dealStatus: 'LOST' }], false),
      );
      expect(roleLookups()).toBe(0);
    });

    it('applies to a delete rule too', async () => {
      dealRuleRepository.find.mockResolvedValue([
        { ...T01_EXEMPTING_MANAGERS, name: 'T21', kind: 'BLOCK_DELETE', whenField: 'dealStatus', whenValues: 'WON', ruleFields: '' },
      ]);
      queryBuilder.getMany.mockResolvedValue([
        { id: OPPORTUNITY_ID, dealStatus: 'WON' },
      ]);

      await deleteDeals(false, API_KEY_AUTH);
      await refusalOf(deleteDeals(false, USER_AUTH));
    });

    it('a saved rule must name existing roles', async () => {
      const error = await refusalOf(
        service.assertCreate(USER_AUTH, 'dealRule', [T01_EXEMPTING_MANAGERS], false),
      );

      expect(error.message).toBe(
        'Regra de negócio inválida. T01: "Papéis que podem ignorar": o papel "Dono" não existe nesta conta.',
      );
      await service.assertCreate(
        USER_AUTH,
        'dealRule',
        [{ ...T01_EXEMPTING_MANAGERS, exceptRoles: 'GESTOR, vendedor' }],
        false,
      );
    });

    it('reads the workspace roles only when a saved rule exempts some', async () => {
      await service.assertCreate(USER_AUTH, 'dealRule', [X02], false);
      expect(
        workspaceCacheService.getOrRecompute.mock.calls.some(([, keys]) =>
          (keys as string[]).includes('flatRoleMaps'),
        ),
      ).toBe(false);
    });
  });

  describe('TRANSITION', () => {
    beforeEach(() => dealRuleRepository.find.mockResolvedValue([X02]));

    it('limits where the field may go from one of the values', async () => {
      opportunityRepository.findOne.mockResolvedValue({
        id: OPPORTUNITY_ID,
        stage: 'NEW',
      });

      const error = await refusalOf(
        service.assertUpdateOne(USER_AUTH, 'opportunity', OPPORTUNITY_ID, {
          stage: 'MEETING',
        }),
      );

      expect(error.message).toBe(
        `${REFUSED} X02: de Novo só se vai para Triagem.`,
      );
      await service.assertUpdateOne(USER_AUTH, 'opportunity', OPPORTUNITY_ID, {
        stage: 'SCREENING',
      });
    });

    it('a saved rule must use options of a SELECT field', async () => {
      const error = await refusalOf(
        service.assertCreate(
          USER_AUTH,
          'dealRule',
          [{ ...X02, allowedValues: 'SCREENING, FECHADO' }],
          false,
        ),
      );

      expect(error.message).toBe(
        'Regra de negócio inválida. X02: "Valores permitidos": "FECHADO" não é uma opção de "stage".',
      );
    });
  });

  describe('@futureTask', () => {
    const moveToMeeting = () =>
      service.assertUpdateOne(USER_AUTH, 'opportunity', OPPORTUNITY_ID, {
        stage: 'MEETING',
      });

    beforeEach(() => {
      dealRuleRepository.find.mockResolvedValue([X03]);
      opportunityRepository.findOne.mockResolvedValue({
        id: OPPORTUNITY_ID,
        stage: 'NEW',
      });
    });

    it('refuses a deal without an open future task, in one query', async () => {
      const error = await refusalOf(moveToMeeting());

      expect(error.message).toBe(
        `${REFUSED} X03: agende o próximo passo. Falta: Próximo passo (tarefa futura).`,
      );
      expect(taskTargetRepository.find).toHaveBeenCalledTimes(1);
      expect(taskTargetRepository.find).toHaveBeenCalledWith({
        where: { targetOpportunityId: In([OPPORTUNITY_ID]) },
        relations: ['task'],
      });
    });

    it('accepts a deal with an open task due later', async () => {
      taskTargetRepository.find.mockResolvedValue([
        { targetOpportunityId: OPPORTUNITY_ID, task: { status: 'DONE', dueAt: '2999-01-01' } },
        { targetOpportunityId: OPPORTUNITY_ID, task: { status: 'TODO', dueAt: '2999-01-01' } },
      ]);

      await moveToMeeting();
    });

    it('refuses a done task', async () => {
      taskTargetRepository.find.mockResolvedValue([
        { targetOpportunityId: OPPORTUNITY_ID, task: { status: 'DONE', dueAt: '2999-01-01' } },
      ]);

      await refusalOf(moveToMeeting());
    });

    it('does not look up tasks when the rule does not apply, nor for a created deal', async () => {
      await service.assertUpdateOne(USER_AUTH, 'opportunity', OPPORTUNITY_ID, {
        stage: 'PROPOSAL',
      });
      await refusalOf(
        service.assertCreate(USER_AUTH, 'opportunity', [{ stage: 'MEETING' }], false),
      );
      expect(taskTargetRepository.find).not.toHaveBeenCalled();
    });
  });
});
