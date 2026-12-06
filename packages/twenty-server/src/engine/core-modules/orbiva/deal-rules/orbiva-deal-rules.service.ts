import { Injectable, Logger } from '@nestjs/common';

import { FieldMetadataType, RelationType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { In } from 'typeorm';

import { type ObjectRecordFilter } from 'src/engine/api/graphql/workspace-query-builder/interfaces/object-record.interface';

import {
  CommonQueryRunnerException,
  CommonQueryRunnerExceptionCode,
} from 'src/engine/api/common/common-query-runners/errors/common-query-runner.exception';
import { CommonQueryParser } from 'src/engine/api/common/common-query-parsers/common-query.parser';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { type FlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/flat-field-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { getFlatFieldsFromFlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/utils/get-flat-fields-for-flat-object-metadata.util';
import {
  DEAL_STATUS_FIELD_NAME,
  type DealFieldInfo,
  type DealRecord,
  type DealRule,
  type DealSchema,
  dealRuleCodeOf,
  effectiveDealRuleRecords,
  evaluateDealRules,
  parseDealRule,
  requireApplies,
} from 'src/engine/core-modules/orbiva/deal-rules/deal-rules.evaluator';
import { buildSystemAuthContext } from 'src/engine/twenty-orm/utils/build-system-auth-context.util';
import { WorkspaceOrmManager } from 'src/engine/twenty-orm/workspace-orm.manager';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

const OPPORTUNITY = 'opportunity';
const DEAL_RULE_OBJECT_NAME = 'dealRule';
const MAX_LISTED_REFUSALS = 3;

type Repository = ReturnType<
  WorkspaceOrmManager['getRepositoryWithoutPermissionChecks']
>;

type WorkspaceDealMetadata = {
  schema: DealSchema;
  hasDealRuleObject: boolean;
  buildQueryParser: (objectName: string) => CommonQueryParser;
};

type PendingWrite = {
  label: string;
  before: DealRecord | null;
  data: DealRecord;
};

const isPlainObject = (value: unknown): value is DealRecord =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  !(value instanceof Date);

const isNestedRelationWrite = (value: unknown): value is DealRecord =>
  isPlainObject(value) && ('connect' in value || 'disconnect' in value);

// A relation can be written as `<name>Id` or as a nested connect/disconnect.
const normalizeIncomingData = (data: DealRecord): DealRecord =>
  Object.fromEntries(
    Object.entries(data).map(([key, value]) => {
      if (!isNestedRelationWrite(value)) {
        return [key, value];
      }

      const connectWhere = (value.connect as { where?: DealRecord } | undefined)
        ?.where;

      // ponytail: connect by a unique field other than id resolves to null, so a rule that needs
      // the relation refuses (fail closed). lostReason has no other unique field today.
      return [
        `${key}Id`,
        typeof connectWhere?.id === 'string' ? connectWhere.id : null,
      ];
    }),
  );

// Composite fields (closedAmount) may be written partially: keep the parts not sent.
export const mergeDealRecord = (
  before: DealRecord | null,
  data: DealRecord,
): DealRecord => {
  const after: DealRecord = { ...(before ?? {}) };

  for (const [key, value] of Object.entries(normalizeIncomingData(data))) {
    const previous = after[key];

    after[key] =
      isPlainObject(value) && isPlainObject(previous)
        ? {
            ...previous,
            ...Object.fromEntries(
              Object.entries(value).filter(([, part]) => part !== undefined),
            ),
          }
        : value;
  }

  return after;
};

export const todayInSaoPaulo = (now: Date = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

// What a rule may reference: every field read on the record by its name, plus the many-to-one
// relations, read by their join column `<name>Id`. One-to-many and morph relations are left out.
const buildDealSchema = (
  fields: FlatFieldMetadata[],
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>,
  flatFieldMetadataMaps: FlatEntityMaps<FlatFieldMetadata>,
): DealSchema => {
  const infoOf = (field: FlatFieldMetadata): DealFieldInfo | null => {
    if (field.type === FieldMetadataType.MORPH_RELATION) {
      return null;
    }
    if (field.type !== FieldMetadataType.RELATION) {
      return { label: field.label, key: field.name, activeRecordObject: null };
    }
    if (
      (field.settings as { relationType?: string } | null)?.relationType !==
      RelationType.MANY_TO_ONE
    ) {
      return null;
    }

    const target = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: field.relationTargetObjectMetadataId ?? '',
      flatEntityMaps: flatObjectMetadataMaps,
    });
    const targetHasIsActive =
      isDefined(target) &&
      getFlatFieldsFromFlatObjectMetadata(target, flatFieldMetadataMaps).some(
        (targetField) => targetField.name === 'isActive',
      );

    return {
      label: field.label,
      key: `${field.name}Id`,
      activeRecordObject: targetHasIsActive ? target.nameSingular : null,
    };
  };

  return {
    fields: new Map(
      fields.flatMap((field) => {
        const info = infoOf(field);

        return info === null ? [] : [[field.name, info] as const];
      }),
    ),
    stageFieldNames: fields
      .filter(
        (field) =>
          field.type === FieldMetadataType.SELECT &&
          (field.name === 'stage' || field.name.endsWith('Stage')),
      )
      .map((field) => field.name),
  };
};

// A rule record is checked when it is saved; an inactive one is not, so a broken rule can always
// be switched off.
const ruleRecordErrors = (record: DealRecord, schema: DealSchema): string[] => {
  if (record.isActive === false) {
    return [];
  }

  const parsed = parseDealRule(record, schema);
  const code = dealRuleCodeOf(record);

  if (!('error' in parsed)) {
    return [];
  }

  return [code === '' ? parsed.error : `${code}: ${parsed.error}`];
};

// Known limits of a pre-query hook (accepted for this proof):
// - It reads the current records before the write and outside its transaction, so two
//   concurrent writes on the same record can both pass and race.
// - Server code writing through the ORM repositories directly (not through the common query
//   runners) bypasses hooks, and so bypasses these rules.
// - updateMany resolves its filter without the caller's row-level permissions: a record the
//   caller cannot write but that breaks a rule still refuses the whole request.
@Injectable()
export class OrbivaDealRulesService {
  private readonly logger = new Logger(OrbivaDealRulesService.name);

  constructor(
    private readonly workspaceOrmManager: WorkspaceOrmManager,
    private readonly workspaceCacheService: WorkspaceCacheService,
  ) {}

  async assertCreate(
    workspaceId: string,
    objectName: string,
    rows: DealRecord[],
    upsert: boolean,
  ): Promise<void> {
    await this.assertWrites(workspaceId, objectName, async (repository) => {
      const ids = upsert
        ? rows.map((row) => row.id).filter((id) => typeof id === 'string')
        : [];
      // ponytail: upsert rows are matched by id only; opportunity has no other unique field.
      const existing =
        ids.length > 0
          ? await repository.find({ where: { id: In(ids) }, withDeleted: true })
          : [];

      return rows.map((row, index) => ({
        // A single created record needs no row number in the message.
        label: rows.length > 1 ? `Linha ${index + 1}` : '',
        before:
          existing.find(
            (record) => isDefined(row.id) && record.id === row.id,
          ) ?? null,
        data: row,
      }));
    });
  }

  async assertUpdateOne(
    workspaceId: string,
    objectName: string,
    id: string,
    data: DealRecord,
  ): Promise<void> {
    await this.assertWrites(workspaceId, objectName, async (repository) => {
      const before = await repository.findOne({ where: { id } });

      // A missing record is reported by the query runner itself.
      return isDefined(before) ? [{ label: '', before, data }] : [];
    });
  }

  async assertUpdateMany(
    workspaceId: string,
    objectName: string,
    filter: Partial<ObjectRecordFilter>,
    data: DealRecord,
  ): Promise<void> {
    await this.assertWrites(
      workspaceId,
      objectName,
      async (repository, metadata) => {
        const queryBuilder = repository.createQueryBuilder(objectName);

        metadata.buildQueryParser(objectName).applyFilterToBuilder({
          queryBuilder,
          objectNameSingular: objectName,
          recordFilter: filter,
        });

        const records = (await queryBuilder.getMany()) as DealRecord[];

        return records.map((before) => ({
          // A rule refusal already starts with the rule code.
          label:
            objectName === DEAL_RULE_OBJECT_NAME
              ? ''
              : String(before.name ?? before.id),
          before,
          data,
        }));
      },
    );
  }

  // Null when the workspace has no deal status field (orbiva-base not installed): no-op.
  private async loadMetadata(
    workspaceId: string,
  ): Promise<WorkspaceDealMetadata | null> {
    const { objectIdByName, flatObjectMetadataMaps, flatFieldMetadataMaps } =
      await this.workspaceCacheService.getOrRecompute(workspaceId, [
        'objectIdByName',
        'flatObjectMetadataMaps',
        'flatFieldMetadataMaps',
      ]);

    const objectOf = (objectName: string) =>
      findFlatEntityByIdInFlatEntityMaps({
        flatEntityId: objectIdByName[objectName],
        flatEntityMaps: flatObjectMetadataMaps,
      });
    const opportunity = objectOf(OPPORTUNITY);

    if (!isDefined(opportunity)) {
      return null;
    }

    const fields = getFlatFieldsFromFlatObjectMetadata(
      opportunity,
      flatFieldMetadataMaps,
    );

    if (!fields.some((field) => field.name === DEAL_STATUS_FIELD_NAME)) {
      return null;
    }

    return {
      schema: buildDealSchema(
        fields,
        flatObjectMetadataMaps,
        flatFieldMetadataMaps,
      ),
      hasDealRuleObject: isDefined(objectOf(DEAL_RULE_OBJECT_NAME)),
      buildQueryParser: (objectName) =>
        new CommonQueryParser({
          flatObjectMetadata: objectOf(objectName) as FlatObjectMetadata,
          flatObjectMetadataMaps,
          flatFieldMetadataMaps,
        }),
    };
  }

  private async assertWrites(
    workspaceId: string,
    objectName: string,
    loadPendingWrites: (
      repository: Repository,
      metadata: WorkspaceDealMetadata,
    ) => Promise<PendingWrite[]>,
  ): Promise<void> {
    const metadata = await this.loadMetadata(workspaceId);

    if (metadata === null) {
      return;
    }

    const isRuleWrite = objectName === DEAL_RULE_OBJECT_NAME;

    const refusals = await this.workspaceOrmManager.executeInWorkspaceContext(
      async () => {
        const writes = await loadPendingWrites(
          this.workspaceOrmManager.getRepositoryWithoutPermissionChecks(
            objectName,
          ),
          metadata,
        );
        const afters = writes.map(({ before, data }) =>
          mergeDealRecord(before, data),
        );
        const messages = isRuleWrite
          ? afters.map((after) => ruleRecordErrors(after, metadata.schema))
          : await this.evaluateDeals(workspaceId, metadata, writes, afters);

        return writes.flatMap(({ label }, index) =>
          messages[index].map((message) =>
            label === '' ? message : `${label}: ${message}`,
          ),
        );
      },
      buildSystemAuthContext(workspaceId),
    );

    if (refusals.length > 0) {
      throwRefusal(
        isRuleWrite
          ? 'Regra de negócio inválida.'
          : 'Operação recusada pelas regras de negócio.',
        refusals,
      );
    }
  }

  private async evaluateDeals(
    workspaceId: string,
    metadata: WorkspaceDealMetadata,
    writes: PendingWrite[],
    afters: DealRecord[],
  ): Promise<string[][]> {
    const rules = await this.loadRules(workspaceId, metadata);
    const activeIds = await this.findActiveIds(rules, afters, metadata.schema);
    const today = todayInSaoPaulo();

    return writes.map(({ before }, index) =>
      evaluateDealRules({
        rules,
        before,
        after: afters[index],
        today,
        activeIds,
      }).map(({ message }) => message),
    );
  }

  private async loadRules(
    workspaceId: string,
    metadata: WorkspaceDealMetadata,
  ): Promise<DealRule[]> {
    // ponytail: one extra query per opportunity write; cache the records per workspace if it
    // shows in profiles.
    const records = metadata.hasDealRuleObject
      ? ((await this.workspaceOrmManager
          .getRepositoryWithoutPermissionChecks(DEAL_RULE_OBJECT_NAME)
          .find()) as DealRecord[])
      : [];

    return effectiveDealRuleRecords(records).flatMap((record) => {
      const parsed = parseDealRule(record, metadata.schema);

      if ('error' in parsed) {
        this.logger.warn(
          `Skipping malformed deal rule "${dealRuleCodeOf(record)}" of workspace ${workspaceId}: ${parsed.error}`,
        );

        return [];
      }

      return [parsed.rule];
    });
  }

  // One query per relation used by an `activeRecord` check of a rule that applies.
  private async findActiveIds(
    rules: DealRule[],
    afters: DealRecord[],
    schema: DealSchema,
  ): Promise<Map<string, Set<string>>> {
    const wanted = new Map<string, Set<string>>();

    for (const rule of rules) {
      for (const field of rule.fields.filter(
        ({ check }) => check === 'activeRecord',
      )) {
        for (const after of afters.filter((after) =>
          requireApplies(rule, after),
        )) {
          const id = after[field.key];

          if (typeof id === 'string') {
            wanted.set(
              field.name,
              (wanted.get(field.name) ?? new Set<string>()).add(id),
            );
          }
        }
      }
    }

    const activeIds = new Map<string, Set<string>>();

    for (const [fieldName, ids] of wanted) {
      const targets = await this.workspaceOrmManager
        .getRepositoryWithoutPermissionChecks(
          schema.fields.get(fieldName)?.activeRecordObject as string,
        )
        .find({ where: { id: In([...ids]), isActive: true } });

      activeIds.set(
        fieldName,
        new Set(targets.map((target) => target.id as string)),
      );
    }

    return activeIds;
  }
}

const throwRefusal = (prefix: string, refusals: string[]): never => {
  const listed = refusals.slice(0, MAX_LISTED_REFUSALS);
  const hidden = refusals.length - listed.length;
  const text = `${prefix} ${listed.join(' ')}${
    hidden > 0 ? ` (e mais ${hidden})` : ''
  }`;

  // Portuguese is the source text: no catalog entry exists for this id, so every locale gets
  // it. Passed as a value so record names cannot break the ICU message.
  throw new CommonQueryRunnerException(
    text,
    CommonQueryRunnerExceptionCode.INVALID_ARGS_DATA,
    {
      userFriendlyMessage: {
        id: 'orbiva.dealRules.refused',
        message: '{text}',
        values: { text },
      },
    },
  );
};
