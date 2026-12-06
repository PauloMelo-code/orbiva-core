import {
  type DealFieldInfo,
  type DealRecord,
  type DealRuleInput,
  type DealSchema,
  effectiveDealRuleRecords,
  evaluateDealRules,
  parseDealRule,
} from 'src/engine/core-modules/orbiva/deal-rules/deal-rules.evaluator';

const TODAY = '2026-12-05';
const ACTIVE_REASON = 'b0f6a1c2-0000-4000-8000-000000000001';

const field = (
  name: string,
  label: string,
  relation?: Pick<DealFieldInfo, 'activeRecordObject'>,
): [string, DealFieldInfo] => [
  name,
  {
    label,
    key: relation === undefined ? name : `${name}Id`,
    activeRecordObject: relation?.activeRecordObject ?? null,
  },
];

const SCHEMA: DealSchema = {
  fields: new Map([
    field('name', 'Nome'),
    field('dealStatus', 'Situação do negócio'),
    field('stage', 'Etapa'),
    field('opticalStage', 'Etapa ótica'),
    field('amount', 'Valor'),
    field('saleDate', 'Data da venda'),
    field('closedAmount', 'Valor fechado'),
    field('paymentMethod', 'Forma de pagamento'),
    field('leadSource', 'Origem do lead'),
    field('lostReason', 'Motivo de perda', {
      activeRecordObject: 'lostReason',
    }),
    field('company', 'Empresa', { activeRecordObject: null }),
  ]),
  stageFieldNames: ['stage', 'opticalStage'],
};

const COMPLETE_SALE: DealRecord = {
  saleDate: TODAY,
  closedAmount: { amountMicros: 150_000_000, currencyCode: 'BRL' },
  paymentMethod: 'PIX',
  leadSource: 'WHATSAPP',
};

const rulesFrom = (records: DealRecord[]) =>
  effectiveDealRuleRecords(records).flatMap((record) => {
    const parsed = parseDealRule(record, SCHEMA);

    return 'rule' in parsed ? [parsed.rule] : [];
  });

type EvaluateArgs = Partial<DealRuleInput> & {
  after: DealRecord;
  records?: DealRecord[];
};

const evaluate = ({ records = [], ...input }: EvaluateArgs) =>
  evaluateDealRules({
    rules: rulesFrom(records),
    before: null,
    today: TODAY,
    activeIds: new Map([['lostReason', new Set([ACTIVE_REASON])]]),
    ...input,
  });

const rulesOf = (input: EvaluateArgs) =>
  evaluate(input).map((violation) => violation.rule);

const errorOf = (record: DealRecord) => {
  const parsed = parseDealRule(record, SCHEMA);

  return 'error' in parsed ? parsed.error : null;
};

const X01: DealRecord = {
  name: 'X01',
  kind: 'REQUIRE',
  whenField: 'stage',
  whenValues: 'PROPOSAL',
  ruleFields: 'amount:positive',
  message: 'proposta precisa de valor.',
};

describe('evaluateDealRules with the built-in rules', () => {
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

    it('explains the rule in Portuguese and names the missing field', () => {
      expect(evaluate({ after: { dealStatus: 'LOST' } })[0].message).toBe(
        'T01: para marcar o negócio como perdido, escolha um motivo de perda ativo. Falta: Motivo de perda.',
      );
    });
  });

  describe('T20 won requires the sale fields', () => {
    it('accepts WON with every sale field', () => {
      expect(
        rulesOf({ after: { dealStatus: 'WON', ...COMPLETE_SALE } }),
      ).toEqual([]);
    });

    it('lists every missing field by its label', () => {
      const [violation] = evaluate({ after: { dealStatus: 'WON' } });

      expect(violation.rule).toBe('T20');
      expect(violation.message).toBe(
        'T20: para marcar o negócio como ganho, preencha a data da venda (até hoje), o valor fechado (maior que zero), a forma de pagamento e a origem do lead. Falta: Data da venda, Valor fechado, Forma de pagamento, Origem do lead.',
      );
    });

    it('refuses a sale date after today in Sao Paulo', () => {
      const [violation] = evaluate({
        after: { dealStatus: 'WON', ...COMPLETE_SALE, saleDate: '2026-12-06' },
      });

      expect(violation.message).toMatch(/Falta: Data da venda\.$/);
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

    it('says that reopening is not allowed yet', () => {
      const [violation] = evaluate({
        before: { dealStatus: 'LOST', lostReasonId: ACTIVE_REASON },
        after: { dealStatus: 'OPEN', lostReasonId: ACTIVE_REASON },
      });

      expect(violation.message).toBe(
        'T04: este negócio já foi encerrado como ganho ou perdido; a situação e a etapa não podem mais mudar. Reabrir um negócio ainda não é permitido.',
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

describe('rules from records', () => {
  it('a record replaces the built-in rule of the same code, trimmed and case-insensitive', () => {
    const records = [
      {
        ...X01,
        name: ' t20 ',
        whenField: 'dealStatus',
        whenValues: 'WON',
        ruleFields: 'paymentMethod',
      },
    ];

    expect(
      rulesOf({ records, after: { dealStatus: 'WON', paymentMethod: 'PIX' } }),
    ).toEqual([]);
    expect(evaluate({ records, after: { dealStatus: 'WON' } })[0].message).toBe(
      't20: proposta precisa de valor. Falta: Forma de pagamento.',
    );
  });

  it('an inactive record turns the built-in rule off', () => {
    expect(
      rulesOf({
        records: [{ name: 'T01', isActive: false }],
        after: { dealStatus: 'LOST' },
      }),
    ).toEqual([]);
  });

  it('a record with another code adds a rule after the built-in ones', () => {
    const records = [X01];

    expect(
      evaluate({ records, after: { stage: 'PROPOSAL' } }).map(
        ({ message }) => message,
      ),
    ).toEqual(['X01: proposta precisa de valor. Falta: Valor.']);
    expect(
      rulesOf({
        records,
        after: { stage: 'PROPOSAL', amount: { amountMicros: 1 } },
      }),
    ).toEqual([]);
    expect(rulesOf({ records, after: { stage: 'NEW' } })).toEqual([]);
    expect(rulesFrom(records).map((rule) => rule.code)).toEqual([
      'T04',
      'T01',
      'T20',
      'T21',
      'X01',
    ]);
  });

  it('@stages freezes every stage-like field', () => {
    const records = [
      {
        name: 'F01',
        kind: 'FREEZE',
        whenField: 'stage',
        whenValues: 'CUSTOMER',
        ruleFields: '@stages',
        message: 'cliente não volta.',
      },
    ];
    const before = { stage: 'CUSTOMER', opticalStage: 'A' };

    expect(
      rulesOf({ records, before, after: { ...before, opticalStage: 'B' } }),
    ).toEqual(['F01']);
    expect(
      evaluate({ records, before, after: { ...before, stage: 'NEW' } })[0]
        .message,
    ).toBe('F01: cliente não volta.');
    expect(
      rulesOf({ records, before, after: { ...before, name: 'outro' } }),
    ).toEqual([]);
  });

  it('a malformed record is dropped, never thrown', () => {
    expect(
      rulesFrom([{ ...X01, ruleFields: 'doesNotExist' }]).map((rule) => rule.code),
    ).toEqual(['T04', 'T01', 'T20', 'T21']);
  });
});

describe('checks', () => {
  const passes = (fields: string, after: DealRecord) =>
    rulesOf({
      records: [
        {
          ...X01,
          name: 'C01',
          whenField: 'dealStatus',
          whenValues: 'OPEN',
          ruleFields: fields,
        },
      ],
      after: { dealStatus: 'OPEN', ...after },
    }).length === 0;

  it('filled is the default and refuses null, undefined and empty text', () => {
    expect(passes('leadSource', { leadSource: 'PIX' })).toBe(true);
    expect(passes('leadSource:filled', { leadSource: 0 })).toBe(true);
    expect(passes('leadSource', { leadSource: '' })).toBe(false);
    expect(passes('leadSource', { leadSource: null })).toBe(false);
    expect(passes('leadSource', {})).toBe(false);
  });

  it.each([
    [5, true],
    ['5', true],
    [{ amountMicros: 1 }, true],
    [0, false],
    [-1, false],
    ['', false],
    ['abc', false],
    [null, false],
    [{ amountMicros: 0 }, false],
  ])('positive on %p is %p', (amount, expected) => {
    expect(passes('amount:positive', { amount })).toBe(expected);
  });

  it.each([
    [TODAY, true],
    ['2026-01-01', true],
    ['2026-12-06', false],
    [null, false],
    ['', false],
  ])('notFuture on %p is %p', (saleDate, expected) => {
    expect(passes('saleDate:notFuture', { saleDate })).toBe(expected);
  });

  it('activeRecord reads <name>Id and needs an active target', () => {
    expect(
      passes('lostReason:activeRecord', { lostReasonId: ACTIVE_REASON }),
    ).toBe(true);
    expect(passes('lostReason:activeRecord', { lostReasonId: 'other' })).toBe(
      false,
    );
    expect(
      passes('lostReason:activeRecord', { lostReason: ACTIVE_REASON }),
    ).toBe(false);
  });

  it('filled on a relation reads <name>Id', () => {
    expect(passes('company', { companyId: 'c1' })).toBe(true);
    expect(passes('company', {})).toBe(false);
  });
});

describe('parseDealRule', () => {
  it('parses the field list, trimming spaces, with filled as default check', () => {
    const parsed = parseDealRule(
      {
        ...X01,
        whenValues: ' PROPOSAL , MEETING ,',
        ruleFields: ' amount : positive , leadSource ',
      },
      SCHEMA,
    );

    expect(parsed).toEqual({
      rule: {
        code: 'X01',
        kind: 'REQUIRE',
        whenField: 'stage',
        whenValues: ['PROPOSAL', 'MEETING'],
        fields: [
          { name: 'amount', check: 'positive', label: 'Valor', key: 'amount' },
          {
            name: 'leadSource',
            check: 'filled',
            label: 'Origem do lead',
            key: 'leadSource',
          },
        ],
        allowedValues: [],
        exceptRoles: [],
        message: 'proposta precisa de valor.',
      },
    });
  });

  it('expands @stages in a FREEZE rule', () => {
    const parsed = parseDealRule(
      { ...X01, kind: 'FREEZE', ruleFields: 'dealStatus,@stages' },
      SCHEMA,
    );

    expect(
      'rule' in parsed && parsed.rule.fields.map(({ name }) => name),
    ).toEqual(['dealStatus', 'stage', 'opticalStage']);
  });

  it.each([
    ['empty code', { name: '  ' }, 'informe o código'],
    ['unknown kind', { kind: 'BLOCK' }, 'escolha o tipo'],
    ['missing kind', { kind: null }, 'escolha o tipo'],
    ['unknown when field', { whenField: 'etapa' }, '"etapa" não existe'],
    ['empty values', { whenValues: ' , ' }, 'Tiver um destes valores'],
    ['empty fields', { ruleFields: '' }, 'informe ao menos um campo'],
    ['unknown field', { ruleFields: 'amount, foo' }, '"foo" não existe'],
    ['unknown check', { ruleFields: 'amount:big' }, '"amount:big" não existe'],
    ['two checks', { ruleFields: 'amount:positive:filled' }, 'não existe'],
    [
      'activeRecord on a plain field',
      { ruleFields: 'amount:activeRecord' },
      '"amount" não é',
    ],
    [
      'activeRecord on a relation without isActive',
      { ruleFields: 'company:activeRecord' },
      '"company" não é',
    ],
    ['@stages in REQUIRE', { ruleFields: '@stages' }, 'só vale em Congelar'],
    ['empty message', { message: '' }, 'informe a mensagem'],
  ])('refuses %s', (_label, change, text) => {
    expect(errorOf({ ...X01, ...change })).toContain(text);
  });

  it('accepts every built-in rule', () => {
    expect(rulesFrom([]).map((rule) => rule.code)).toEqual([
      'T04',
      'T01',
      'T20',
      'T21',
    ]);
  });
});
