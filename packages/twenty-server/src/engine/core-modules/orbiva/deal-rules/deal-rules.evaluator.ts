// Business rules on opportunities, evaluated on the record as it would be after a write.
// Field names are those added by the orbiva-base app (twenty-apps/orbiva-base in the product repo).
// User-facing text is Brazilian Portuguese on purpose: see the README row for this module.

export type DealRecord = Record<string, unknown>;

export type DealRuleId = 'T01' | 'T04' | 'T20';

export type DealRuleViolation = { rule: DealRuleId; message: string };

export type DealRuleInput = {
  // null when the write creates the record.
  before: DealRecord | null;
  after: DealRecord;
  // YYYY-MM-DD in America/Sao_Paulo.
  today: string;
  // `stage` and the SELECT fields whose name ends with "Stage" (niche funnels).
  stageFieldNames: string[];
  activeLostReasonIds: ReadonlySet<string>;
};

export const DEAL_STATUS_FIELD_NAME = 'dealStatus';

const CLOSED_STATUSES = ['WON', 'LOST'];

const statusOf = (record: DealRecord): string =>
  typeof record[DEAL_STATUS_FIELD_NAME] === 'string'
    ? (record[DEAL_STATUS_FIELD_NAME] as string)
    : 'OPEN';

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

const amountMicrosOf = (value: unknown): number => {
  if (value === null || typeof value !== 'object') {
    return 0;
  }

  const amount = Number((value as { amountMicros?: unknown }).amountMicros);

  return Number.isFinite(amount) ? amount : 0;
};

type DealRule = {
  id: DealRuleId;
  // Returns the Portuguese explanation when the rule is broken, null otherwise.
  check: (input: DealRuleInput) => string | null;
};

// Adding a rule = one entry here plus its spec.
const DEAL_RULES: DealRule[] = [
  {
    id: 'T04',
    check: ({ before, after, stageFieldNames }) => {
      if (before === null || !CLOSED_STATUSES.includes(statusOf(before))) {
        return null;
      }

      const changedFields = [DEAL_STATUS_FIELD_NAME, ...stageFieldNames].filter(
        (fieldName) =>
          (before[fieldName] ?? null) !== (after[fieldName] ?? null),
      );

      if (changedFields.length === 0) {
        return null;
      }

      const closedAs = statusOf(before) === 'WON' ? 'ganho' : 'perdido';

      return `T04: este negócio já foi encerrado como ${closedAs}; a situação e a etapa não podem mais mudar. Reabrir um negócio ainda não é permitido.`;
    },
  },
  {
    id: 'T01',
    check: ({ after, activeLostReasonIds }) => {
      if (statusOf(after) !== 'LOST') {
        return null;
      }

      const lostReasonId = after.lostReasonId;

      return typeof lostReasonId === 'string' &&
        activeLostReasonIds.has(lostReasonId)
        ? null
        : 'T01: para marcar o negócio como perdido, escolha um motivo de perda ativo.';
    },
  },
  {
    id: 'T20',
    check: ({ after, today }) => {
      if (statusOf(after) !== 'WON') {
        return null;
      }

      const saleDate = toIsoDate(after.saleDate);
      const missing = [
        saleDate === null && 'data da venda',
        saleDate !== null && saleDate > today && 'data da venda até hoje',
        amountMicrosOf(after.closedAmount) <= 0 &&
          'valor fechado maior que zero',
        !isFilled(after.paymentMethod) && 'forma de pagamento',
        !isFilled(after.leadSource) && 'origem do lead',
      ].filter((item): item is string => typeof item === 'string');

      return missing.length === 0
        ? null
        : `T20: para marcar o negócio como ganho, preencha: ${missing.join(', ')}.`;
    },
  },
];

export const evaluateDealRules = (input: DealRuleInput): DealRuleViolation[] =>
  DEAL_RULES.flatMap(({ id, check }) => {
    const message = check(input);

    return message === null ? [] : [{ rule: id, message }];
  });
