// Business rules on opportunities, evaluated on the record as it would be after a write.
// A rule comes from a built-in default or from a `dealRule` record of the orbiva-base app
// (twenty-apps/orbiva-base in the product repo). One parser serves both the evaluation and the
// validation of a rule record when it is saved.
// User-facing text is Brazilian Portuguese on purpose: see the README row for this module.

export type DealRecord = Record<string, unknown>;

export type DealRuleKind = 'REQUIRE' | 'FREEZE';

export type DealRuleCheck =
  | 'filled'
  | 'positive'
  | 'notFuture'
  | 'activeRecord';

export type DealRuleField = {
  name: string;
  check: DealRuleCheck;
  // Resolved from the workspace metadata by the parser.
  label: string;
  // The key holding the value on the record: the field name, or `<name>Id` for a relation.
  key: string;
};

export type DealRule = {
  code: string;
  kind: DealRuleKind;
  whenField: string;
  whenValues: string[];
  fields: DealRuleField[];
  message: string;
};

// What the parser needs to know about the opportunity object of a workspace.
export type DealFieldInfo = {
  label: string;
  key: string;
  // nameSingular of the relation target when it has an `isActive` field, else null.
  activeRecordObject: string | null;
};

export type DealSchema = {
  fields: ReadonlyMap<string, DealFieldInfo>;
  // `stage` and the SELECT fields whose name ends with "Stage" (niche funnels).
  stageFieldNames: string[];
};

export type DealRuleViolation = { rule: string; message: string };

export type DealRuleInput = {
  rules: DealRule[];
  // null when the write creates the record.
  before: DealRecord | null;
  after: DealRecord;
  // YYYY-MM-DD in America/Sao_Paulo.
  today: string;
  // Ids of the active target records, per field name, for the `activeRecord` check.
  activeIds: ReadonlyMap<string, ReadonlySet<string>>;
};

export const DEAL_STATUS_FIELD_NAME = 'dealStatus';

const STAGES_TOKEN = '@stages';
const KINDS: DealRuleKind[] = ['REQUIRE', 'FREEZE'];
const CHECKS: DealRuleCheck[] = [
  'filled',
  'positive',
  'notFuture',
  'activeRecord',
];

// Same shape as a `dealRule` record. Order matters: refusals are listed in this order.
export const DEFAULT_DEAL_RULE_RECORDS: DealRecord[] = [
  {
    name: 'T04',
    kind: 'FREEZE',
    whenField: DEAL_STATUS_FIELD_NAME,
    whenValues: 'WON,LOST',
    ruleFields: `${DEAL_STATUS_FIELD_NAME},${STAGES_TOKEN}`,
    message:
      'este negócio já foi encerrado como ganho ou perdido; a situação e a etapa não podem mais mudar. Reabrir um negócio ainda não é permitido.',
  },
  {
    name: 'T01',
    kind: 'REQUIRE',
    whenField: DEAL_STATUS_FIELD_NAME,
    whenValues: 'LOST',
    ruleFields: 'lostReason:activeRecord',
    message:
      'para marcar o negócio como perdido, escolha um motivo de perda ativo.',
  },
  {
    name: 'T20',
    kind: 'REQUIRE',
    whenField: DEAL_STATUS_FIELD_NAME,
    whenValues: 'WON',
    ruleFields:
      'saleDate:notFuture, closedAmount:positive, paymentMethod, leadSource',
    message:
      'para marcar o negócio como ganho, preencha a data da venda (até hoje), o valor fechado (maior que zero), a forma de pagamento e a origem do lead.',
  },
];

const textOf = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

const listOf = (value: unknown): string[] =>
  textOf(value)
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '');

export const dealRuleCodeOf = (record: DealRecord): string =>
  textOf(record.name);

// Defaults, each replaced by the record with the same code (trimmed, case-insensitive), plus the
// records with other codes. An inactive record removes the rule.
export const effectiveDealRuleRecords = (
  records: DealRecord[],
): DealRecord[] => {
  const byCode = new Map<string, DealRecord>();

  for (const record of [...DEFAULT_DEAL_RULE_RECORDS, ...records]) {
    byCode.set(dealRuleCodeOf(record).toUpperCase(), record);
  }

  return [...byCode.values()].filter((record) => record.isActive !== false);
};

export type ParsedDealRule = { rule: DealRule } | { error: string };

// Returns the rule, or the Portuguese reason why the record is not a valid rule.
export const parseDealRule = (
  record: DealRecord,
  schema: DealSchema,
): ParsedDealRule => {
  const code = dealRuleCodeOf(record);
  const kind = record.kind as DealRuleKind;
  const whenField = textOf(record.whenField);
  const whenValues = listOf(record.whenValues);
  const message = textOf(record.message);
  const tokens = listOf(record.ruleFields);

  if (code === '') {
    return { error: 'informe o código da regra.' };
  }
  if (!KINDS.includes(kind)) {
    return { error: 'escolha o tipo: Exigir campos ou Congelar campos.' };
  }
  if (!schema.fields.has(whenField)) {
    return { error: `"Quando o campo": ${unknownFieldText(whenField)}` };
  }
  if (whenValues.length === 0) {
    return { error: 'informe ao menos um valor em "Tiver um destes valores".' };
  }
  if (tokens.length === 0) {
    return { error: 'informe ao menos um campo em "Campos".' };
  }
  if (message === '') {
    return { error: 'informe a mensagem da regra.' };
  }

  const fields: DealRuleField[] = [];

  for (const token of tokens) {
    if (token === STAGES_TOKEN) {
      if (kind === 'REQUIRE') {
        return { error: `${STAGES_TOKEN} só vale em Congelar campos.` };
      }
      fields.push(
        ...schema.stageFieldNames.map((name) =>
          fieldOf(name, 'filled', schema),
        ),
      );
      continue;
    }

    const [name, check = 'filled', ...extra] = token
      .split(':')
      .map((part) => part.trim());
    const info = schema.fields.get(name);

    if (info === undefined) {
      return { error: `"Campos": ${unknownFieldText(name)}` };
    }
    if (!CHECKS.includes(check as DealRuleCheck) || extra.length > 0) {
      return {
        error: `a conferência "${token}" não existe; use filled, positive, notFuture ou activeRecord.`,
      };
    }
    if (check === 'activeRecord' && info.activeRecordObject === null) {
      return {
        error: `activeRecord só vale para uma relação com um registro que tenha o campo "isActive"; "${name}" não é.`,
      };
    }
    fields.push(fieldOf(name, check as DealRuleCheck, schema));
  }

  return { rule: { code, kind, whenField, whenValues, fields, message } };
};

const unknownFieldText = (name: string): string =>
  `o campo "${name}" não existe no negócio ou não pode ser usado em regras.`;

const fieldOf = (
  name: string,
  check: DealRuleCheck,
  schema: DealSchema,
): DealRuleField => {
  const info = schema.fields.get(name);

  return { name, check, label: info?.label ?? name, key: info?.key ?? name };
};

const isFilled = (value: unknown): boolean =>
  value !== null && value !== undefined && value !== '';

// DATE values arrive as 'YYYY-MM-DD' strings or as Date objects.
export const toIsoDate = (value: unknown): string | null => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : value.toISOString().slice(0, 10);
  }

  return typeof value === 'string' && value.length >= 10
    ? value.slice(0, 10)
    : null;
};

// A number, a numeric string, or a currency object (amountMicros may be read as a string).
const isPositive = (value: unknown): boolean => {
  const amount =
    value !== null && typeof value === 'object'
      ? Number((value as { amountMicros?: unknown }).amountMicros)
      : typeof value === 'number' || (typeof value === 'string' && value !== '')
        ? Number(value)
        : Number.NaN;

  return Number.isFinite(amount) && amount > 0;
};

const passes = (
  field: DealRuleField,
  after: DealRecord,
  today: string,
  activeIds: DealRuleInput['activeIds'],
): boolean => {
  const value = after[field.key];

  switch (field.check) {
    case 'filled':
      return isFilled(value);
    case 'positive':
      return isPositive(value);
    case 'notFuture': {
      const date = toIsoDate(value);

      return date !== null && date <= today;
    }
    case 'activeRecord':
      return (
        typeof value === 'string' &&
        (activeIds.get(field.name)?.has(value) ?? false)
      );
  }
};

// ponytail: values are compared as JSON, so a Date read back against the same day sent as text
// counts as a change. The default rule only freezes SELECT fields; normalize when a rule needs it.
const sameValue = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export const requireApplies = (rule: DealRule, after: DealRecord): boolean =>
  rule.kind === 'REQUIRE' &&
  rule.whenValues.includes(String(after[rule.whenField]));

const violationOf = (
  rule: DealRule,
  { before, after, today, activeIds }: DealRuleInput,
): string | null => {
  if (rule.kind === 'FREEZE') {
    const frozen =
      before !== null &&
      rule.whenValues.includes(String(before[rule.whenField]));
    const changed = rule.fields.some(
      (field) => !sameValue(before?.[field.key], after[field.key]),
    );

    return frozen && changed ? `${rule.code}: ${rule.message}` : null;
  }

  if (!requireApplies(rule, after)) {
    return null;
  }

  const missing = rule.fields
    .filter((field) => !passes(field, after, today, activeIds))
    .map((field) => field.label);

  return missing.length === 0
    ? null
    : `${rule.code}: ${rule.message} Falta: ${missing.join(', ')}.`;
};

export const evaluateDealRules = (input: DealRuleInput): DealRuleViolation[] =>
  input.rules.flatMap((rule) => {
    const message = violationOf(rule, input);

    return message === null ? [] : [{ rule: rule.code, message }];
  });
