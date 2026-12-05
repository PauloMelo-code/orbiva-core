import { Injectable } from '@nestjs/common';

import { FieldMetadataType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { In } from 'typeorm';

import { type ObjectRecordFilter } from 'src/engine/api/graphql/workspace-query-builder/interfaces/object-record.interface';

import {
  CommonQueryRunnerException,
  CommonQueryRunnerExceptionCode,
} from 'src/engine/api/common/common-query-runners/errors/common-query-runner.exception';
import { CommonQueryParser } from 'src/engine/api/common/common-query-parsers/common-query.parser';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { getFlatFieldsFromFlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/utils/get-flat-fields-for-flat-object-metadata.util';
import {
  DEAL_STATUS_FIELD_NAME,
  type DealRecord,
  evaluateDealRules,
} from 'src/engine/core-modules/orbiva/deal-rules/deal-rules.evaluator';
import { buildSystemAuthContext } from 'src/engine/twenty-orm/utils/build-system-auth-context.util';
import { WorkspaceOrmManager } from 'src/engine/twenty-orm/workspace-orm.manager';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

const OBJECT_NAME = 'opportunity';
const MAX_LISTED_REFUSALS = 3;

type OpportunityMetadata = {
  stageFieldNames: string[];
  buildQueryParser: () => CommonQueryParser;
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

// The relation can be written as `lostReasonId` or as a nested connect/disconnect.
const normalizeIncomingData = (data: DealRecord): DealRecord => {
  if (!isPlainObject(data.lostReason)) {
    return data;
  }

  const { lostReason, ...rest } = data;
  const connectWhere = (
    lostReason.connect as { where?: DealRecord } | undefined
  )?.where;

  // ponytail: connect by a unique field other than id resolves to null, so LOST is refused
  // (fail closed). lostReason has no other unique field today.
  return {
    ...rest,
    lostReasonId: typeof connectWhere?.id === 'string' ? connectWhere.id : null,
  };
};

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

// Known limits of a pre-query hook (accepted for this proof):
// - It reads the current records before the write and outside its transaction, so two
//   concurrent writes on the same record can both pass and race.
// - Server code writing through the ORM repositories directly (not through the common query
//   runners) bypasses hooks, and so bypasses these rules.
// - updateMany resolves its filter without the caller's row-level permissions: a record the
//   caller cannot write but that breaks a rule still refuses the whole request.
@Injectable()
export class OrbivaDealRulesService {
  constructor(
    private readonly workspaceOrmManager: WorkspaceOrmManager,
    private readonly workspaceCacheService: WorkspaceCacheService,
  ) {}

  async assertCreate(
    workspaceId: string,
    rows: DealRecord[],
    upsert: boolean,
  ): Promise<void> {
    await this.assertWrites(workspaceId, async (repository) => {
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
    id: string,
    data: DealRecord,
  ): Promise<void> {
    await this.assertWrites(workspaceId, async (repository) => {
      const before = await repository.findOne({ where: { id } });

      // A missing record is reported by the query runner itself.
      return isDefined(before) ? [{ label: '', before, data }] : [];
    });
  }

  async assertUpdateMany(
    workspaceId: string,
    filter: Partial<ObjectRecordFilter>,
    data: DealRecord,
  ): Promise<void> {
    await this.assertWrites(workspaceId, async (repository, metadata) => {
      const queryBuilder = repository.createQueryBuilder(OBJECT_NAME);

      metadata.buildQueryParser().applyFilterToBuilder({
        queryBuilder,
        objectNameSingular: OBJECT_NAME,
        recordFilter: filter,
      });

      const records = (await queryBuilder.getMany()) as DealRecord[];

      return records.map((before) => ({
        label: String(before.name ?? before.id),
        before,
        data,
      }));
    });
  }

  // Null when the workspace has no deal status field (orbiva-base not installed): no-op.
  private async loadOpportunityMetadata(
    workspaceId: string,
  ): Promise<OpportunityMetadata | null> {
    const { objectIdByName, flatObjectMetadataMaps, flatFieldMetadataMaps } =
      await this.workspaceCacheService.getOrRecompute(workspaceId, [
        'objectIdByName',
        'flatObjectMetadataMaps',
        'flatFieldMetadataMaps',
      ]);

    const flatObjectMetadata = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: objectIdByName[OBJECT_NAME],
      flatEntityMaps: flatObjectMetadataMaps,
    });

    if (!isDefined(flatObjectMetadata)) {
      return null;
    }

    const fields = getFlatFieldsFromFlatObjectMetadata(
      flatObjectMetadata,
      flatFieldMetadataMaps,
    );

    if (!fields.some((field) => field.name === DEAL_STATUS_FIELD_NAME)) {
      return null;
    }

    return {
      stageFieldNames: fields
        .filter(
          (field) =>
            field.type === FieldMetadataType.SELECT &&
            (field.name === 'stage' || field.name.endsWith('Stage')),
        )
        .map((field) => field.name),
      buildQueryParser: () =>
        new CommonQueryParser({
          flatObjectMetadata,
          flatObjectMetadataMaps,
          flatFieldMetadataMaps,
        }),
    };
  }

  private async assertWrites(
    workspaceId: string,
    loadPendingWrites: (
      repository: ReturnType<
        WorkspaceOrmManager['getRepositoryWithoutPermissionChecks']
      >,
      metadata: OpportunityMetadata,
    ) => Promise<PendingWrite[]>,
  ): Promise<void> {
    const metadata = await this.loadOpportunityMetadata(workspaceId);

    if (metadata === null) {
      return;
    }

    const today = todayInSaoPaulo();

    const refusals = await this.workspaceOrmManager.executeInWorkspaceContext(
      async () => {
        const writes = await loadPendingWrites(
          this.workspaceOrmManager.getRepositoryWithoutPermissionChecks(
            OBJECT_NAME,
          ),
          metadata,
        );
        const afters = writes.map(({ before, data }) =>
          mergeDealRecord(before, data),
        );
        const activeLostReasonIds = await this.findActiveLostReasonIds(afters);

        return writes.flatMap(({ label, before }, index) =>
          evaluateDealRules({
            before,
            after: afters[index],
            today,
            stageFieldNames: metadata.stageFieldNames,
            activeLostReasonIds,
          }).map(({ message }) =>
            label === '' ? message : `${label}: ${message}`,
          ),
        );
      },
      buildSystemAuthContext(workspaceId),
    );

    if (refusals.length > 0) {
      throwRefusal(refusals);
    }
  }

  private async findActiveLostReasonIds(
    afters: DealRecord[],
  ): Promise<Set<string>> {
    const ids = [
      ...new Set(
        afters
          .filter((after) => after[DEAL_STATUS_FIELD_NAME] === 'LOST')
          .map((after) => after.lostReasonId)
          .filter((id): id is string => typeof id === 'string'),
      ),
    ];

    if (ids.length === 0) {
      return new Set();
    }

    const reasons = await this.workspaceOrmManager
      .getRepositoryWithoutPermissionChecks('lostReason')
      .find({ where: { id: In(ids), isActive: true } });

    return new Set(reasons.map((reason) => reason.id as string));
  }
}

const throwRefusal = (refusals: string[]): never => {
  const listed = refusals.slice(0, MAX_LISTED_REFUSALS);
  const hidden = refusals.length - listed.length;
  const text = `Operação recusada pelas regras de negócio. ${listed.join(' ')}${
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
