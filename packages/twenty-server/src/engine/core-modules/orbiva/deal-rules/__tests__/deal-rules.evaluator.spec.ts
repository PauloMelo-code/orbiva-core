import {
  type DealRecord,
  type DealRuleInput,
  evaluateDealRules,
} from 'src/engine/core-modules/orbiva/deal-rules/deal-rules.evaluator';

const TODAY = '2026-12-05';
const ACTIVE_REASON = 'b0f6a1c2-0000-4000-8000-000000000001';

const COMPLETE_SALE: DealRecord = {
  saleDate: TODAY,
  closedAmount: { amountMicros: 150_000_000, currencyCode: 'BRL' },
  paymentMethod: 'PIX',
  leadSource: 'WHATSAPP',
};

const evaluate = (input: Partial<DealRuleInput> & { after: DealRecord }) =>
  evaluateDealRules({
    before: null,
    today: TODAY,
    stageFieldNames: ['stage', 'opticalStage'],
    activeLostReasonIds: new Set([ACTIVE_REASON]),
    ...input,
  });

const rulesOf = (input: Partial<DealRuleInput> & { after: DealRecord }) =>
  evaluate(input).map((violation) => violation.rule);

describe('evaluateDealRules', () => {
  it('accepts an open deal without any sale field', () => {
    expect(rulesOf({ after: { name: 'Venda' } })).toEqual([]);
    expect(rulesOf({ after: { dealStatus: 'OPEN' } })).toEqual([]);
  });

  describe('T01 lost requires an active lost reason', () => {
    it('refuses LOST without a reason', () => {
      expect(rulesOf({ after: { dealStatus: 'LOST' } })).toEqual(['T01']);
      expect(
        rulesOf({ after: { dealStatus: 'LOST', lostReasonId: null } }),
      ).toEqual(['T01']);
    });

    it('refuses LOST with an unknown or inactive reason', () => {
      expect(
        rulesOf({
          after: {
            dealStatus: 'LOST',
            lostReasonId: 'b0f6a1c2-0000-4000-8000-000000000099',
          },
        }),
      ).toEqual(['T01']);
    });

    it('accepts LOST with an active reason', () => {
      expect(
        rulesOf({ after: { dealStatus: 'LOST', lostReasonId: ACTIVE_REASON } }),
      ).toEqual([]);
    });

    it('explains the rule in Portuguese', () => {
      expect(evaluate({ after: { dealStatus: 'LOST' } })[0].message).toBe(
        'T01: para marcar o negócio como perdido, escolha um motivo de perda ativo.',
      );
    });
  });

  describe('T20 won requires the sale fields', () => {
    it('accepts WON with every sale field', () => {
      expect(
        rulesOf({ after: { dealStatus: 'WON', ...COMPLETE_SALE } }),
      ).toEqual([]);
    });

    it('lists every missing field', () => {
      const [violation] = evaluate({ after: { dealStatus: 'WON' } });

      expect(violation.rule).toBe('T20');
      expect(violation.message).toBe(
        'T20: para marcar o negócio como ganho, preencha: data da venda, valor fechado maior que zero, forma de pagamento, origem do lead.',
      );
    });

    it('refuses a sale date after today in Sao Paulo', () => {
      const [violation] = evaluate({
        after: { dealStatus: 'WON', ...COMPLETE_SALE, saleDate: '2026-12-06' },
      });

      expect(violation.message).toContain('data da venda até hoje');
    });

    it('accepts a sale date given as a Date', () => {
      expect(
        rulesOf({
          after: {
            dealStatus: 'WON',
            ...COMPLETE_SALE,
            saleDate: new Date('2026-12-01T00:00:00Z'),
          },
        }),
      ).toEqual([]);
    });

    it.each([
      ['zero', { amountMicros: 0, currencyCode: 'BRL' }],
      ['negative', { amountMicros: -1, currencyCode: 'BRL' }],
      ['null amount', { amountMicros: null, currencyCode: 'BRL' }],
      ['null', null],
    ])('refuses a %s closed amount', (_label, closedAmount) => {
      expect(
        rulesOf({
          after: { dealStatus: 'WON', ...COMPLETE_SALE, closedAmount },
        }),
      ).toEqual(['T20']);
    });

    it('accepts an amount read from the database as a string', () => {
      expect(
        rulesOf({
          after: {
            dealStatus: 'WON',
            ...COMPLETE_SALE,
            closedAmount: { amountMicros: '1000000', currencyCode: 'BRL' },
          },
        }),
      ).toEqual([]);
    });
  });

  describe('T04 a closed deal is frozen', () => {
    const wonBefore: DealRecord = {
      dealStatus: 'WON',
      stage: 'CUSTOMER',
      opticalStage: 'DELIVERED',
      name: 'Venda',
      ...COMPLETE_SALE,
    };

    it.each([
      ['status', { dealStatus: 'OPEN' }],
      ['standard stage', { stage: 'NEW' }],
      ['niche stage', { opticalStage: 'QUOTE' }],
      ['stage cleared', { opticalStage: null }],
    ])('refuses a change of %s', (_label, change) => {
      expect(
        rulesOf({ before: wonBefore, after: { ...wonBefore, ...change } }),
      ).toContain('T04');
    });

    it('allows editing other fields', () => {
      expect(
        rulesOf({
          before: wonBefore,
          after: { ...wonBefore, name: 'Venda (editada)' },
        }),
      ).toEqual([]);
    });

    it('ignores a stage field that is not listed as stage-like', () => {
      expect(
        rulesOf({
          before: wonBefore,
          after: { ...wonBefore, opticalStage: 'QUOTE' },
          stageFieldNames: ['stage'],
        }),
      ).toEqual([]);
    });

    it('says that reopening is not allowed yet', () => {
      const [violation] = evaluate({
        before: { dealStatus: 'LOST', lostReasonId: ACTIVE_REASON },
        after: { dealStatus: 'OPEN', lostReasonId: ACTIVE_REASON },
      });

      expect(violation.message).toBe(
        'T04: este negócio já foi encerrado como perdido; a situação e a etapa não podem mais mudar. Reabrir um negócio ainda não é permitido.',
      );
    });

    it('does not freeze an open deal', () => {
      expect(
        rulesOf({
          before: { dealStatus: 'OPEN', stage: 'NEW' },
          after: { dealStatus: 'OPEN', stage: 'MEETING' },
        }),
      ).toEqual([]);
    });

    it('reports every broken rule at once', () => {
      expect(
        rulesOf({
          before: wonBefore,
          after: { ...wonBefore, dealStatus: 'LOST' },
        }),
      ).toEqual(['T04', 'T01']);
    });
  });
});
