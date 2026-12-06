import { FieldMetadataType, RelationType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import {
  CommonQueryRunnerException,
  CommonQueryRunnerExceptionCode,
} from 'src/engine/api/common/common-query-runners/errors/common-query-runner.exception';
import { type WorkspaceAuthContext } from 'src/engine/core-modules/auth/types/workspace-auth-context.type';
import {
  type DealFieldInfo,
  type DealRecord,
  type DealSchema,
} from 'src/engine/core-modules/orbiva/deal-rules/deal-rules.evaluator';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import {
  type FlatFieldMetadataOptionMapsForOptions,
  resolveFlatFieldMetadataOptions,
} from 'src/engine/metadata-modules/flat-field-metadata-option/utils/resolve-flat-field-metadata-options.util';
import { type FlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/flat-field-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { getFlatFieldsFromFlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/utils/get-flat-fields-for-flat-object-metadata.util';
import { type FlatRoleMaps } from 'src/engine/metadata-modules/flat-role/types/flat-role-maps.type';
import { type UserWorkspaceRoleMap } from 'src/engine/metadata-modules/role-target/types/user-workspace-role-map.type';

const MAX_LISTED_REFUSALS = 3;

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
export const buildDealSchema = (
  fields: FlatFieldMetadata[],
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>,
  flatFieldMetadataMaps: FlatEntityMaps<FlatFieldMetadata>,
  flatFieldMetadataOptionMaps: FlatFieldMetadataOptionMapsForOptions,
): DealSchema => {
  const infoOf = (field: FlatFieldMetadata): DealFieldInfo | null => {
    if (field.type === FieldMetadataType.MORPH_RELATION) {
      return null;
    }
    if (field.type === FieldMetadataType.SELECT) {
      const options = resolveFlatFieldMetadataOptions({
        flatFieldMetadata: field,
        flatFieldMetadataOptionMaps,
      }) as { value: string }[] | null;

      return {
        label: field.label,
        key: field.name,
        activeRecordObject: null,
        options: (options ?? []).map((option) => option.value),
      };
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

export type RoleCacheData = {
  userWorkspaceRoleMap: UserWorkspaceRoleMap;
  apiKeyRoleMap: Record<string, string>;
  flatRoleMaps: FlatRoleMaps;
};

// Labels of the caller's workspace roles: a signed-in user's roles, or an API key's role.
// An application or system context has no role.
export const callerRoleLabelsOf = (
  authContext: WorkspaceAuthContext,
  { userWorkspaceRoleMap, apiKeyRoleMap, flatRoleMaps }: RoleCacheData,
): string[] => {
  const roleIds =
    authContext.type === 'user'
      ? (userWorkspaceRoleMap[authContext.userWorkspaceId] ?? [])
      : authContext.type === 'apiKey'
        ? [apiKeyRoleMap[authContext.apiKey.id]].filter(isDefined)
        : [];

  return roleIds.flatMap((roleId) => {
    const role = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: roleId,
      flatEntityMaps: flatRoleMaps,
    });

    return isDefined(role) ? [role.label] : [];
  });
};

// Every role label of the workspace, in lower case.
export const workspaceRoleLabelsOf = (
  flatRoleMaps: FlatRoleMaps,
): Set<string> =>
  new Set(
    Object.values(flatRoleMaps.byUniversalIdentifier)
      .filter(isDefined)
      .map((role) => role.label.toLowerCase()),
  );

// A task read through its taskTarget: not deleted, not DONE, due later than now.
export const isOpenFutureTask = (task: unknown, now: Date): boolean =>
  isPlainObject(task) &&
  !isDefined(task.deletedAt) &&
  task.status !== 'DONE' &&
  isDefined(task.dueAt) &&
  new Date(task.dueAt as string | Date).getTime() > now.getTime();

export const throwRefusal = (prefix: string, refusals: string[]): never => {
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
