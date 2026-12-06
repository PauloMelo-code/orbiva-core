// Shared setup of the service specs. Each spec mocks CommonQueryParser itself (jest.mock is
// hoisted per file).
import { FieldMetadataType, RelationType } from 'twenty-shared/types';

import { CommonQueryRunnerException } from 'src/engine/api/common/common-query-runners/errors/common-query-runner.exception';
import { type WorkspaceAuthContext } from 'src/engine/core-modules/auth/types/workspace-auth-context.type';
import { OrbivaDealRulesService } from 'src/engine/core-modules/orbiva/deal-rules/orbiva-deal-rules.service';
import { type WorkspaceOrmManager } from 'src/engine/twenty-orm/workspace-orm.manager';
import { type WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

export const WORKSPACE_ID = '7f1c2b4e-2222-4a3b-9c2d-000000000001';
export const USER_WORKSPACE_ID = '7f1c2b4e-2222-4a3b-9c2d-0000000000a1';
export const API_KEY_ID = '7f1c2b4e-2222-4a3b-9c2d-0000000000b1';
export const OPPORTUNITY_ID = 'a1a1a1a1-0000-4000-8000-000000000001';
export const ACTIVE_REASON = 'b0f6a1c2-0000-4000-8000-000000000001';
export const REFUSED = 'Operação recusada pelas regras de negócio.';

// A signed-in user holding the role "Vendedor".
export const USER_AUTH = {
  type: 'user',
  workspace: { id: WORKSPACE_ID },
  userWorkspaceId: USER_WORKSPACE_ID,
} as WorkspaceAuthContext;

// An API key holding the role "Gestor".
export const API_KEY_AUTH = {
  type: 'apiKey',
  workspace: { id: WORKSPACE_ID },
  apiKey: { id: API_KEY_ID },
} as WorkspaceAuthContext;

export const APPLICATION_AUTH = {
  type: 'application',
  workspace: { id: WORKSPACE_ID },
} as WorkspaceAuthContext;

export const SALE = {
  saleDate: '2026-01-10',
  closedAmount: { amountMicros: 150_000_000, currencyCode: 'BRL' },
  paymentMethod: 'PIX',
  leadSource: 'WHATSAPP',
};

export const X01 = {
  name: 'X01',
  kind: 'REQUIRE',
  whenField: 'stage',
  whenValues: 'PROPOSAL',
  ruleFields: 'amount:positive',
  message: 'proposta precisa de valor.',
};

const mapsOf = <T extends { id: string }>(entities: T[]) => ({
  byUniversalIdentifier: Object.fromEntries(entities.map((e) => [e.id, e])),
  universalIdentifierById: Object.fromEntries(
    entities.map((e) => [e.id, e.id]),
  ),
});

// [name, type, many-to-one relation target]
export type FieldSpec = [string, FieldMetadataType, string?];

export const OPPORTUNITY_FIELDS: FieldSpec[] = [
  ['name', FieldMetadataType.TEXT],
  ['stage', FieldMetadataType.SELECT],
  ['opticalStage', FieldMetadataType.SELECT],
  ['nextStage', FieldMetadataType.TEXT],
  ['dealStatus', FieldMetadataType.SELECT],
  ['amount', FieldMetadataType.CURRENCY],
  ['saleDate', FieldMetadataType.DATE],
  ['closedAmount', FieldMetadataType.CURRENCY],
  ['paymentMethod', FieldMetadataType.SELECT],
  ['leadSource', FieldMetadataType.SELECT],
  ['lostReason', FieldMetadataType.RELATION, 'lostReason'],
];

const STAGE_OPTIONS = ['NEW', 'SCREENING', 'MEETING', 'PROPOSAL', 'CUSTOMER'];

// Fields get their name as label, except lostReason. `stage` has the standard options.
export const buildCache = (objects: Record<string, FieldSpec[]>) => {
  const fields = Object.entries(objects).flatMap(([objectName, specs]) =>
    specs.map(([name, type, target]) => ({
      id: `field-${objectName}-${name}`,
      name,
      label: name === 'lostReason' ? 'Motivo de perda' : name,
      type,
      options:
        name === 'stage'
          ? STAGE_OPTIONS.map((value, position) => ({ value, position }))
          : null,
      settings: target ? { relationType: RelationType.MANY_TO_ONE } : null,
      relationTargetObjectMetadataId: target ? `object-${target}` : null,
    })),
  );

  return {
    objectIdByName: Object.fromEntries(
      Object.keys(objects).map((name) => [name, `object-${name}`]),
    ),
    flatObjectMetadataMaps: mapsOf(
      Object.keys(objects).map((name) => ({
        id: `object-${name}`,
        nameSingular: name,
        fieldIds: fields
          .filter((f) => f.id.startsWith(`field-${name}-`))
          .map((f) => f.id),
      })),
    ),
    flatFieldMetadataMaps: mapsOf(fields),
    flatFieldMetadataOptionMaps: { byUniversalIdentifier: {} },
    flatRoleMaps: mapsOf([
      { id: 'role-seller', label: 'Vendedor' },
      { id: 'role-manager', label: 'Gestor' },
    ]),
    userWorkspaceRoleMap: { [USER_WORKSPACE_ID]: ['role-seller'] },
    apiKeyRoleMap: { [API_KEY_ID]: 'role-manager' },
  };
};

export const WITH_APP: Record<string, FieldSpec[]> = {
  opportunity: OPPORTUNITY_FIELDS,
  lostReason: [
    ['name', FieldMetadataType.TEXT],
    ['isActive', FieldMetadataType.BOOLEAN],
  ],
  dealRule: [['name', FieldMetadataType.TEXT]],
};

export const refusalOf = async (
  promise: Promise<void>,
): Promise<CommonQueryRunnerException> => {
  const error = await promise.then(
    () => undefined,
    (caught: unknown) => caught,
  );

  expect(error).toBeInstanceOf(CommonQueryRunnerException);

  return error as CommonQueryRunnerException;
};

// The service over mocked repositories and cache. `reset` restores the defaults: no records,
// no rule records, ACTIVE_REASON is the only active lost reason, no task targets.
export const createServiceHarness = () => {
  const queryBuilder = { getMany: jest.fn(), withDeleted: jest.fn() };
  const opportunityRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(() => queryBuilder),
  };
  const lostReasonRepository = { find: jest.fn() };
  const dealRuleRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(() => queryBuilder),
  };
  const taskTargetRepository = { find: jest.fn() };
  const repositories: Record<string, unknown> = {
    opportunity: opportunityRepository,
    lostReason: lostReasonRepository,
    dealRule: dealRuleRepository,
    taskTarget: taskTargetRepository,
  };
  const workspaceOrmManager = {
    executeInWorkspaceContext: jest.fn((fn: () => unknown) => fn()),
    getRepositoryWithoutPermissionChecks: jest.fn(
      (name: string) => repositories[name],
    ),
  };
  const workspaceCacheService = { getOrRecompute: jest.fn() };
  const service = new OrbivaDealRulesService(
    workspaceOrmManager as unknown as WorkspaceOrmManager,
    workspaceCacheService as unknown as WorkspaceCacheService,
  );

  const reset = () => {
    jest.clearAllMocks();
    workspaceCacheService.getOrRecompute.mockResolvedValue(
      buildCache(WITH_APP),
    );
    opportunityRepository.find.mockResolvedValue([]);
    opportunityRepository.findOne.mockResolvedValue(null);
    dealRuleRepository.find.mockResolvedValue([]);
    dealRuleRepository.findOne.mockResolvedValue(null);
    taskTargetRepository.find.mockResolvedValue([]);
    queryBuilder.getMany.mockResolvedValue([]);
    lostReasonRepository.find.mockImplementation(
      async ({ where }: { where: { id: { value: string[] } } }) =>
        where.id.value
          .filter((id) => id === ACTIVE_REASON)
          .map((id) => ({ id })),
    );
  };

  return {
    service,
    reset,
    queryBuilder,
    opportunityRepository,
    lostReasonRepository,
    dealRuleRepository,
    taskTargetRepository,
    workspaceOrmManager,
    workspaceCacheService,
  };
};
