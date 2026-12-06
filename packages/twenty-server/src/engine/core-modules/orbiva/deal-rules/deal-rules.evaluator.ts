// Business rules on opportunities, evaluated on the record as it would be after a write.
// A rule comes from a built-in default or from a `dealRule` record of the orbiva-base app
// (twenty-apps/orbiva-base in the product repo). One parser serves both the evaluation and the
// validation of a rule record when it is saved.
// User-facing text is Brazilian Portuguese on purpose: see the README row for this module.

export type DealRecord = Record<string, unknown>;

export type DealRuleKind = 'REQUIRE' | 'FREEZE' | 'TRANSITION' | 'BLOCK_DELETE';

export type DealRuleCheck =
  | 'filled'
  | 'positive'
  | 'notFuture'
  | 'activeRecord'
  | 'futureTask';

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
  // TRANSITION only: the values `whenField` may change to.
  allowedValues: string[];
  // Role labels whose callers the rule does not bind, as written in the record.
  exceptRoles: string[];
  message: string;
};

// What the parser needs to know about the opportunity object of a workspace.
export type DealFieldInfo = {
  label: string;
  key: string;
  // nameSingular of the relation target when it has an `isActive` field, else null.
  activeRecordObject: string | null;
  // Option values of a SELECT field; absent for other types.
  options?: readonly string[];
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
  // Ids of the deals with an open task due later than now, for `@futureTask`.
  futureTaskDealIds?: ReadonlySet<string>;
  // The write deletes `before`: only BLOCK_DELETE rules apply. Otherwise they never do.
  deleting?: boolean;
};

export const DEAL_STATUS_FIELD_NAME = 'dealStatus';

const STAGES_TOKEN = '@stages';
const NEW_RECORD_TOKEN = '@new';
const FUTURE_TASK_TOKEN = '@futureTask';
const FUTURE_TASK_LABEL = 'Próximo passo (tarefa futura)';
const KIND_LABELS: Record<DealRuleKind, string> = {
  REQUIRE: 'Exigir campos',
  FREEZE: 'Congelar campos',
  TRANSITION: 'Limitar mudança de valor',
  BLOCK_DELETE: 'Impedir exclusão',
};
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
  {
    name: 'T21',
    kind: 'BLOCK_DELETE',
    whenField: DEAL_STATUS_FIELD_NAME,
    whenValues: 'WON',
    message: 'uma venda registrada não pode ser excluída.',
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

// Role labels a rule record exempts, so a save can check them against the workspace roles.
export const dealRuleExceptRolesOf = (record: DealRecord): string[] =>
  listOf(record.exceptRoles);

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
// `roleLabels` (lower case) is given when the record is saved: an exempted role must exist then.
// It is not checked when evaluating, so renaming a role never switches a rule off.
export const parseDealRule = (
  record: DealRecord,
  schema: DealSchema,
  roleLabels?: ReadonlySet<string>,
): ParsedDealRule => {
  const code = dealRuleCodeOf(record);
  const kind = record.kind as DealRuleKind;
  const whenField = textOf(record.whenField);
  const whenInfo = schema.fields.get(whenField);
  const whenValues = listOf(record.whenValues);
  const allowedValues = listOf(record.allowedValues);
  const exceptRoles = dealRuleExceptRolesOf(record);
  const message = textOf(record.message);
  const tokens = listOf(record.ruleFields);
  const usesFields = kind === 'REQUIRE' || kind === 'FREEZE';

  if (code === '') {
    return { error: 'informe o código da regra.' };
  }
  if (!Object.keys(KIND_LABELS).includes(kind)) {
    return {
      error:
        'escolha o tipo: Exigir campos, Congelar campos, Limitar mudança de valor ou Impedir exclusão.',
    };
  }
  if (whenInfo === undefined) {
    return { error: `"Quando o campo": ${unknownFieldText(whenField)}` };
  }
  if (whenValues.length === 0) {
    return { error: 'informe ao menos um valor em "Tiver um destes valores".' };
  }
  if (kind !== 'TRANSITION' && whenValues.includes(NEW_RECORD_TOKEN)) {
    return { error: `${NEW_RECORD_TOKEN} só vale em Limitar mudança de valor.` };
  }
  if (usesFields && tokens.length === 0) {
    return { error: 'informe ao menos um campo em "Campos".' };
  }
  if (!usesFields && tokens.length > 0) {
    return {
      error: `deixe "Campos" vazio: ${KIND_LABELS[kind]} não usa campos.`,
    };
  }
  if (kind === 'TRANSITION' && allowedValues.length === 0) {
    return { error: 'informe ao menos um valor em "Valores permitidos".' };
  }
  if (kind !== 'TRANSITION' && allowedValues.length > 0) {
    return {
      error: `deixe "Valores permitidos" vazio: só vale em ${KIND_LABELS.TRANSITION}.`,
    };
  }
  if (kind === 'TRANSITION') {
    const optionError =
      notAnOptionText(
        'Tiver um destes valores',
        whenValues.filter((value) => value !== NEW_RECORD_TOKEN),
        whenInfo,
      ) ?? notAnOptionText('Valores permitidos', allowedValues, whenInfo);

    if (optionError !== null) {
      return { error: optionError };
    }
  }

  const unknownRole = exceptRoles.find(
    (label) =>
      roleLabels !== undefined && !roleLabels.has(label.toLowerCase()),
  );

  if (unknownRole !== undefined) {
    return {
      error: `"Papéis que podem ignorar": o papel "${unknownRole}" não existe nesta conta.`,
    };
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
    if (token === FUTURE_TASK_TOKEN) {
      if (kind !== 'REQUIRE') {
        return { error: `${FUTURE_TASK_TOKEN} só vale em Exigir campos.` };
      }
      fields.push({
        name: FUTURE_TASK_TOKEN,
        check: 'futureTask',
        label: FUTURE_TASK_LABEL,
        key: 'id',
      });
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

  return {
    rule: {
      code,
      kind,
      whenField,
      whenValues,
      fields,
      allowedValues,
      exceptRoles,
      message,
    },
  };
};

const unknownFieldText = (name: string): string =>
  `o campo "${name}" não existe no negócio ou não pode ser usado em regras.`;

// Values must be options of a SELECT `whenField`; any value goes for another type.
const notAnOptionText = (
  fieldLabel: string,
  values: string[],
  info: DealFieldInfo,
): string | null => {
  const value = values.find(
    (candidate) =>
      info.options !== undefined && !info.options.includes(candidate),
  );

  return value === undefined
    ? null
    : `"${fieldLabel}": "${value}" não é uma opção de "${info.label}".`;
};

const fieldOf = (
  name: string,
  check: DealRuleCheck,
  schema: DealSchema,
): DealRuleField => {
  const info = schema.fields.get(name);

  return { name, check, label: info?.label ?? name, key: info?.key ?? name };
};

// A rule does not bind a caller holding one of its exempted roles (trimmed, case-insensitive).
// A caller without a role (application, system) is never exempt.
export const applicableDealRules = (
  rules: DealRule[],
  callerRoleLabels: string[],
): DealRule[] => {
  const caller = new Set(
    callerRoleLabels.map((label) => label.trim().toLowerCase()),
  );

  return rules.filter(
    (rule) => !rule.exceptRoles.some((label) => caller.has(label.toLowerCase())),
  );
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

const passes = (field: DealRuleField, input: DealRuleInput): boolean => {
  const value = input.after[field.key];

  switch (field.check) {
    case 'filled':
      return isFilled(value);
    case 'positive':
      return isPositive(value);
    case 'notFuture': {
      const date = toIsoDate(value);

      return date !== null && date <= input.today;
    }
    case 'activeRecord':
      return (
        typeof value === 'string' &&
        (input.activeIds.get(field.name)?.has(value) ?? false)
      );
    case 'futureTask':
      // A record being created has no task yet.
      return (
        input.before !== null &&
        (input.futureTaskDealIds?.has(String(input.before.id)) ?? false)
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

// A change of `whenField` away from one of `whenValues`; with `@new`, also the value a created
// record is given. A create that does not send the field gets the field default and is not checked.
const transitionApplies = (
  rule: DealRule,
  before: DealRecord | null,
  after: DealRecord,
): boolean =>
  before === null
    ? rule.whenValues.includes(NEW_RECORD_TOKEN) &&
      after[rule.whenField] !== undefined
    : rule.whenValues.includes(String(before[rule.whenField])) &&
      !sameValue(before[rule.whenField], after[rule.whenField]);

const violationOf = (rule: DealRule, input: DealRuleInput): string | null => {
  const { before, after } = input;
  const refusal = `${rule.code}: ${rule.message}`;

  if ((rule.kind === 'BLOCK_DELETE') !== (input.deleting === true)) {
    return null;
  }

  switch (rule.kind) {
    case 'BLOCK_DELETE':
      return before !== null &&
        rule.whenValues.includes(String(before[rule.whenField]))
        ? refusal
        : null;
    case 'TRANSITION':
      return transitionApplies(rule, before, after) &&
        !rule.allowedValues.includes(String(after[rule.whenField]))
        ? refusal
        : null;
    case 'FREEZE': {
      const frozen =
        before !== null &&
        rule.whenValues.includes(String(before[rule.whenField]));
      const changed = rule.fields.some(
        (field) => !sameValue(before?.[field.key], after[field.key]),
      );

      return frozen && changed ? refusal : null;
    }
    case 'REQUIRE': {
      if (!requireApplies(rule, after)) {
        return null;
      }

      const missing = rule.fields
        .filter((field) => !passes(field, input))
        .map((field) => field.label);

      return missing.length === 0
        ? null
        : `${refusal} Falta: ${missing.join(', ')}.`;
    }
  }
};

export const evaluateDealRules = (input: DealRuleInput): DealRuleViolation[] =>
  input.rules.flatMap((rule) => {
    const message = violationOf(rule, input);

    return message === null ? [] : [{ rule: rule.code, message }];
  });
