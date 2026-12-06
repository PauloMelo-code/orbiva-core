import {
  applicableDealRules,
  type DealFieldInfo,
  type DealRecord,
  type DealRuleInput,
  type DealSchema,
  effectiveDealRuleRecords,
  evaluateDealRules,
  parseDealRule,
} from 'src/engine/core-modules/orbiva/deal-rules/deal-rules.evaluator';

const TODAY = '2026-12-05';

const info = (label: string, options?: string[]): DealFieldInfo => ({
  label,
  key: label,
  activeRecordObject: null,
  options,
});

const SCHEMA: DealSchema = {
  fields: new Map([
    ['name', { ...info('Nome'), key: 'name' }],
    ['amount', { ...info('Valor'), key: 'amount' }],
    [
      'dealStatus',
      { ...info('Situação', ['OPEN', 'WON', 'LOST']), key: 'dealStatus' },
    ],
    [
      'stage',
      {
        ...info('Etapa', ['NEW', 'SCREENING', 'MEETING', 'PROPOSAL']),
        key: 'stage',
      },
    ],
  ]),
  stageFieldNames: ['stage'],
};

const X02: DealRecord = {
  name: 'X02',
  kind: 'TRANSITION',
  whenField: 'stage',
  whenValues: 'NEW',
  allowedValues: 'SCREENING',
  message: 'de Novo só se vai para Triagem.',
};

const X03: DealRecord = {
  name: 'X03',
  kind: 'REQUIRE',
  whenField: 'stage',
  whenValues: 'MEETING',
  ruleFields: '@futureTask, amount',
  message: 'agende o próximo passo.',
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
    activeIds: new Map(),
    ...input,
  });

const rulesOf = (input: EvaluateArgs) =>
  evaluate(input).map((violation) => violation.rule);

const errorOf = (record: DealRecord, roleLabels?: Set<string>) => {
  const parsed = parseDealRule(record, SCHEMA, roleLabels);

  return 'error' in parsed ? parsed.error : null;
};

describe('BLOCK_DELETE, built-in T21', () => {
  const won = { id: 'd1', dealStatus: 'WON' };

  it('refuses deleting a won deal with the rule message', () => {
    expect(evaluate({ before: won, after: won, deleting: true })).toEqual([
      { rule: 'T21', message: 'T21: uma venda registrada não pode ser excluída.' },
    ]);
  });

  it('accepts deleting an open or lost deal', () => {
    for (const dealStatus of ['OPEN', 'LOST']) {
      const before = { id: 'd1', dealStatus };

      expect(rulesOf({ before, after: before, deleting: true })).toEqual([]);
    }
  });

  it('applies only to deletes, and a delete applies no other kind', () => {
    expect(
      rulesOf({ before: won, after: { ...won, name: 'x' } }),
    ).not.toContain('T21');
    expect(
      rulesOf({
        records: [X02],
        before: { stage: 'NEW', dealStatus: 'LOST' },
        after: { stage: 'NEW', dealStatus: 'LOST' },
        deleting: true,
      }),
    ).toEqual([]);
  });

  it('parses without fields and refuses fields or allowed values', () => {
    const t21 = { ...X02, kind: 'BLOCK_DELETE', allowedValues: '' };

    expect(errorOf(t21)).toBeNull();
    expect(errorOf({ ...t21, ruleFields: 'amount' })).toContain(
      'deixe "Campos" vazio: Impedir exclusão não usa campos.',
    );
    expect(errorOf({ ...t21, allowedValues: 'NEW' })).toContain(
      'deixe "Valores permitidos" vazio',
    );
  });
});

describe('TRANSITION', () => {
  const records = [X02];
  const from = (stage: string, change: DealRecord) =>
    rulesOf({
      records,
      before: { stage },
      after: { stage, ...change },
    });

  it('refuses a change from a listed value to a value not allowed', () => {
    expect(from('NEW', { stage: 'MEETING' })).toEqual(['X02']);
    expect(from('NEW', { stage: null })).toEqual(['X02']);
    expect(
      evaluate({ records, before: { stage: 'NEW' }, after: { stage: 'MEETING' } })[0]
        .message,
    ).toBe('X02: de Novo só se vai para Triagem.');
  });

  it('accepts an allowed value, no change, and a change from another value', () => {
    expect(from('NEW', { stage: 'SCREENING' })).toEqual([]);
    expect(from('NEW', { name: 'outro' })).toEqual([]);
    expect(from('MEETING', { stage: 'NEW' })).toEqual([]);
  });

  it('does not apply to a created record without @new', () => {
    expect(rulesOf({ records, after: { stage: 'MEETING' } })).toEqual([]);
  });

  it('with @new also checks the value a created record is given', () => {
    const withNew = [{ ...X02, whenValues: 'NEW, @new', allowedValues: 'NEW,SCREENING' }];

    expect(rulesOf({ records: withNew, after: { stage: 'MEETING' } })).toEqual(['X02']);
    expect(rulesOf({ records: withNew, after: { stage: 'NEW' } })).toEqual([]);
    // Not sent: the field default applies, not checked.
    expect(rulesOf({ records: withNew, after: { name: 'x' } })).toEqual([]);
    expect(
      rulesOf({ records: withNew, before: { stage: 'NEW' }, after: { stage: 'MEETING' } }),
    ).toEqual(['X02']);
  });

  it.each([
    ['empty allowed values', { allowedValues: ' , ' }, 'informe ao menos um valor em "Valores permitidos"'],
    ['an allowed value not an option', { allowedValues: 'SCREENING, FOO' }, '"Valores permitidos": "FOO" não é uma opção de "Etapa".'],
    ['a when value not an option', { whenValues: 'NEW, @new, BAR' }, '"Tiver um destes valores": "BAR" não é uma opção de "Etapa".'],
    ['fields', { ruleFields: 'amount' }, 'deixe "Campos" vazio: Limitar mudança de valor não usa campos.'],
    ['@futureTask', { ruleFields: '@futureTask' }, 'deixe "Campos" vazio'],
  ])('refuses %s', (_label, change, text) => {
    expect(errorOf({ ...X02, ...change })).toContain(text);
  });

  it('accepts any value on a field that is not a SELECT, and @new alone', () => {
    expect(
      errorOf({ ...X02, whenField: 'name', whenValues: 'a', allowedValues: 'b' }),
    ).toBeNull();
    expect(errorOf({ ...X02, whenValues: '@new' })).toBeNull();
  });

  it('refuses @new and allowed values in other kinds', () => {
    expect(errorOf({ ...X03, whenValues: '@new' })).toBe(
      '@new só vale em Limitar mudança de valor.',
    );
    expect(errorOf({ ...X03, allowedValues: 'NEW' })).toContain(
      'só vale em Limitar mudança de valor',
    );
  });
});

describe('exceptRoles', () => {
  const t01 = {
    name: 'T01',
    kind: 'REQUIRE',
    whenField: 'dealStatus',
    whenValues: 'LOST',
    ruleFields: 'amount',
    exceptRoles: ' Dono , Gestor ,',
    message: 'm.',
  };

  it('a rule does not bind a caller holding one of its roles, case-insensitively', () => {
    const rules = rulesFrom([t01]);

    expect(rules.find((rule) => rule.code === 'T01')?.exceptRoles).toEqual([
      'Dono',
      'Gestor',
    ]);
    expect(applicableDealRules(rules, [' gestor '])).toEqual(
      rules.filter((rule) => rule.code !== 'T01'),
    );
    expect(applicableDealRules(rules, ['Vendedor'])).toEqual(rules);
    expect(applicableDealRules(rules, [])).toEqual(rules);
  });

  it('the built-in rules exempt nobody', () => {
    expect(rulesFrom([]).every((rule) => rule.exceptRoles.length === 0)).toBe(
      true,
    );
  });

  it('when saved, each role must exist in the workspace; never checked when evaluating', () => {
    const roles = new Set(['dono', 'gestor', 'vendedor']);

    expect(errorOf(t01, roles)).toBeNull();
    expect(errorOf({ ...t01, exceptRoles: 'Dono, Estagiário' }, roles)).toBe(
      '"Papéis que podem ignorar": o papel "Estagiário" não existe nesta conta.',
    );
    expect(errorOf({ ...t01, exceptRoles: 'Estagiário' })).toBeNull();
  });
});

describe('@futureTask', () => {
  const before = { id: 'd1', stage: 'NEW', amount: 5 };
  const after = { ...before, stage: 'MEETING' };

  it('passes for a deal with an open future task', () => {
    expect(
      rulesOf({ records: [X03], before, after, futureTaskDealIds: new Set(['d1']) }),
    ).toEqual([]);
  });

  it('names the missing next step', () => {
    expect(
      evaluate({ records: [X03], before, after, futureTaskDealIds: new Set(['d2']) })[0]
        .message,
    ).toBe('X03: agende o próximo passo. Falta: Próximo passo (tarefa futura).');
  });

  it('a record being created never passes it', () => {
    expect(
      rulesOf({ records: [X03], after, futureTaskDealIds: new Set(['d1']) }),
    ).toEqual(['X03']);
  });

  it('parses into a futureTask check, only in REQUIRE', () => {
    const parsed = parseDealRule(X03, SCHEMA);

    expect('rule' in parsed && parsed.rule.fields[0]).toEqual({
      name: '@futureTask',
      check: 'futureTask',
      label: 'Próximo passo (tarefa futura)',
      key: 'id',
    });
    expect(errorOf({ ...X03, kind: 'FREEZE' })).toBe(
      '@futureTask só vale em Exigir campos.',
    );
    expect(errorOf({ ...X03, ruleFields: 'amount:futureTask' })).toContain(
      'não existe',
    );
  });
});
