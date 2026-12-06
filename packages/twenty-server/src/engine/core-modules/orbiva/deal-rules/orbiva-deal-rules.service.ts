import { Injectable, Logger } from '@nestjs/common';

import { isDefined } from 'twenty-shared/utils';
import { In } from 'typeorm';

import { type ObjectRecordFilter } from 'src/engine/api/graphql/workspace-query-builder/interfaces/object-record.interface';

import { CommonQueryParser } from 'src/engine/api/common/common-query-parsers/common-query.parser';
import { type WorkspaceAuthContext } from 'src/engine/core-modules/auth/types/workspace-auth-context.type';
import {
  applicableDealRules,
  DEAL_STATUS_FIELD_NAME,
  type DealRecord,
  type DealRule,
  type DealSchema,
  dealRuleCodeOf,
  dealRuleExceptRolesOf,
  effectiveDealRuleRecords,
  evaluateDealRules,
  parseDealRule,
  requireApplies,
} from 'src/engine/core-modules/orbiva/deal-rules/deal-rules.evaluator';
import {
  buildDealSchema,
  callerRoleLabelsOf,
  isOpenFutureTask,
  mergeDealRecord,
  throwRefusal,
  todayInSaoPaulo,
  workspaceRoleLabelsOf,
} from 'src/engine/core-modules/orbiva/deal-rules/orbiva-deal-rules.utils';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { getFlatFieldsFromFlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/utils/get-flat-fields-for-flat-object-metadata.util';
import { buildSystemAuthContext } from 'src/engine/twenty-orm/utils/build-system-auth-context.util';
import { WorkspaceOrmManager } from 'src/engine/twenty-orm/workspace-orm.manager';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

const OPPORTUNITY = 'opportunity';
const DEAL_RULE_OBJECT_NAME = 'dealRule';
const TASK_TARGET_OBJECT_NAME = 'taskTarget';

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

type LoadPendingWrites = (
  repository: Repository,
  metadata: WorkspaceDealMetadata,
) => Promise<PendingWrite[]>;

// Known limits of a pre-query hook (accepted for this proof):
// - It reads the current records before the write and outside its transaction, so two
//   concurrent writes on the same record can both pass and race.
// - Server code writing through the ORM repositories directly (not through the common query
//   runners) bypasses hooks, and so bypasses these rules.
// - updateMany, deleteMany and destroyMany resolve their filter without the caller's row-level
//   permissions: a record the caller cannot write but that breaks a rule still refuses the whole
//   request.
@Injectable()
export class OrbivaDealRulesService {
  private readonly logger = new Logger(OrbivaDealRulesService.name);

  constructor(
    private readonly workspaceOrmManager: WorkspaceOrmManager,
    private readonly workspaceCacheService: WorkspaceCacheService,
  ) {}

  async assertCreate(
    authContext: WorkspaceAuthContext,
    objectName: string,
    rows: DealRecord[],
    upsert: boolean,
  ): Promise<void> {
    await this.assertWrites(authContext, objectName, async (repository) => {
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
    authContext: WorkspaceAuthContext,
    objectName: string,
    id: string,
    data: DealRecord,
  ): Promise<void> {
    await this.assertWrites(authContext, objectName, async (repository) => {
      const before = await repository.findOne({ where: { id } });

      // A missing record is reported by the query runner itself.
      return isDefined(before) ? [{ label: '', before, data }] : [];
    });
  }

  async assertUpdateMany(
    authContext: WorkspaceAuthContext,
    objectName: string,
    filter: Partial<ObjectRecordFilter>,
    data: DealRecord,
  ): Promise<void> {
    await this.assertWrites(authContext, objectName, (repository, metadata) =>
      this.findByFilter(repository, metadata, objectName, filter, false, data),
    );
  }

  // deleteOne/destroyOne pass `{ id: { eq: id } }`. A destroy also reaches soft-deleted records.
  async assertDelete(
    authContext: WorkspaceAuthContext,
    objectName: string,
    filter: Partial<ObjectRecordFilter>,
    destroy: boolean,
  ): Promise<void> {
    await this.assertWrites(
      authContext,
      objectName,
      (repository, metadata) =>
        this.findByFilter(repository, metadata, objectName, filter, destroy),
      true,
    );
  }

  private async findByFilter(
    repository: Repository,
    metadata: WorkspaceDealMetadata,
    objectName: string,
    filter: Partial<ObjectRecordFilter>,
    withDeleted: boolean,
    data: DealRecord = {},
  ): Promise<PendingWrite[]> {
    const queryBuilder = repository.createQueryBuilder(objectName);

    if (withDeleted) {
      queryBuilder.withDeleted();
    }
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
  }

  // Null when the workspace has no deal status field (orbiva-base not installed): no-op.
  private async loadMetadata(
    workspaceId: string,
  ): Promise<WorkspaceDealMetadata | null> {
    const {
      objectIdByName,
      flatObjectMetadataMaps,
      flatFieldMetadataMaps,
      flatFieldMetadataOptionMaps,
    } = await this.workspaceCacheService.getOrRecompute(workspaceId, [
      'objectIdByName',
      'flatObjectMetadataMaps',
      'flatFieldMetadataMaps',
      'flatFieldMetadataOptionMaps',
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
        flatFieldMetadataOptionMaps,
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
    authContext: WorkspaceAuthContext,
    objectName: string,
    loadPendingWrites: LoadPendingWrites,
    deleting = false,
  ): Promise<void> {
    const workspaceId = authContext.workspace.id;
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
          ? await this.validateRuleRecords(workspaceId, metadata, afters)
          : await this.evaluateDeals(
              authContext,
              metadata,
              writes,
              afters,
              deleting,
            );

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

  // A rule record is checked when it is saved; an inactive one is not, so a broken rule can always
  // be switched off. The workspace roles are read only when a record exempts some.
  private async validateRuleRecords(
    workspaceId: string,
    metadata: WorkspaceDealMetadata,
    records: DealRecord[],
  ): Promise<string[][]> {
    const checked = records.filter((record) => record.isActive !== false);
    const roleLabels = checked.some(
      (record) => dealRuleExceptRolesOf(record).length > 0,
    )
      ? workspaceRoleLabelsOf(
          (
            await this.workspaceCacheService.getOrRecompute(workspaceId, [
              'flatRoleMaps',
            ])
          ).flatRoleMaps,
        )
      : undefined;

    return records.map((record) => {
      if (record.isActive === false) {
        return [];
      }

      const parsed = parseDealRule(record, metadata.schema, roleLabels);
      const code = dealRuleCodeOf(record);

      if (!('error' in parsed)) {
        return [];
      }

      return [code === '' ? parsed.error : `${code}: ${parsed.error}`];
    });
  }

  private async evaluateDeals(
    authContext: WorkspaceAuthContext,
    metadata: WorkspaceDealMetadata,
    writes: PendingWrite[],
    afters: DealRecord[],
    deleting: boolean,
  ): Promise<string[][]> {
    const rules = (
      await this.loadRules(authContext.workspace.id, metadata)
    ).filter((rule) => (rule.kind === 'BLOCK_DELETE') === deleting);
    const applying = rules.some((rule) => rule.exceptRoles.length > 0)
      ? applicableDealRules(rules, await this.callerRoleLabels(authContext))
      : rules;
    const activeIds = await this.findActiveIds(
      applying,
      afters,
      metadata.schema,
    );
    const futureTaskDealIds = await this.findFutureTaskDealIds(
      applying,
      writes,
      afters,
    );
    const today = todayInSaoPaulo();

    return writes.map(({ before }, index) =>
      evaluateDealRules({
        rules: applying,
        before,
        after: afters[index],
        today,
        activeIds,
        futureTaskDealIds,
        deleting,
      }).map(({ message }) => message),
    );
  }

  // Read from the workspace cache (role targets and roles), once per hook call.
  private async callerRoleLabels(
    authContext: WorkspaceAuthContext,
  ): Promise<string[]> {
    return callerRoleLabelsOf(
      authContext,
      await this.workspaceCacheService.getOrRecompute(
        authContext.workspace.id,
        ['userWorkspaceRoleMap', 'apiKeyRoleMap', 'flatRoleMaps'],
      ),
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

  // One query for the existing deals that a rule with `@futureTask` applies to. A created deal
  // never passes the check, so it is not looked up.
  private async findFutureTaskDealIds(
    rules: DealRule[],
    writes: PendingWrite[],
    afters: DealRecord[],
  ): Promise<Set<string>> {
    const futureTaskRules = rules.filter((rule) =>
      rule.fields.some(({ check }) => check === 'futureTask'),
    );
    const dealIds = writes.flatMap(({ before }, index) =>
      before !== null &&
      futureTaskRules.some((rule) => requireApplies(rule, afters[index]))
        ? [before.id as string]
        : [],
    );

    if (dealIds.length === 0) {
      return new Set();
    }

    // ponytail: reads every task target of these deals and filters in memory; push the task
    // conditions into the query if deals collect many past tasks.
    const targets = (await this.workspaceOrmManager
      .getRepositoryWithoutPermissionChecks(TASK_TARGET_OBJECT_NAME)
      .find({
        where: { targetOpportunityId: In(dealIds) },
        relations: ['task'],
      })) as DealRecord[];
    const now = new Date();

    return new Set(
      targets
        .filter((target) => isOpenFutureTask(target.task, now))
        .map((target) => target.targetOpportunityId as string),
    );
  }
}
