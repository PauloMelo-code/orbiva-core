import { type WorkspacePreQueryHookInstance } from 'src/engine/api/graphql/workspace-query-runner/workspace-query-hook/interfaces/workspace-query-hook.interface';
import {
  type CreateManyResolverArgs,
  type CreateOneResolverArgs,
  type UpdateManyResolverArgs,
  type UpdateOneResolverArgs,
} from 'src/engine/api/graphql/workspace-resolver-builder/interfaces/workspace-resolvers-builder.interface';

import { WorkspaceQueryHook } from 'src/engine/api/graphql/workspace-query-runner/workspace-query-hook/decorators/workspace-query-hook.decorator';
import { type WorkspaceAuthContext } from 'src/engine/core-modules/auth/types/workspace-auth-context.type';
import { OrbivaDealRulesService } from 'src/engine/core-modules/orbiva/deal-rules/orbiva-deal-rules.service';

// Pre-query hooks run in the common query runner before any SQL, for every origin of the write
// (GraphQL, REST and batch, workflows, apps, MCP/AI tools, CSV import, bulk edit, kanban).
// They throw to refuse the write; otherwise the payload goes on unchanged.
// On `opportunity` they apply the deal rules; on `dealRule` they refuse a malformed rule record.

@WorkspaceQueryHook('opportunity.createOne')
export class OrbivaDealRulesCreateOnePreQueryHook implements WorkspacePreQueryHookInstance {
  constructor(private readonly dealRules: OrbivaDealRulesService) {}

  async execute(
    authContext: WorkspaceAuthContext,
    objectName: string,
    payload: CreateOneResolverArgs,
  ): Promise<CreateOneResolverArgs> {
    await this.dealRules.assertCreate(
      authContext.workspace.id,
      objectName,
      [payload.data],
      payload.upsert === true,
    );

    return payload;
  }
}

@WorkspaceQueryHook('opportunity.createMany')
export class OrbivaDealRulesCreateManyPreQueryHook implements WorkspacePreQueryHookInstance {
  constructor(private readonly dealRules: OrbivaDealRulesService) {}

  async execute(
    authContext: WorkspaceAuthContext,
    objectName: string,
    payload: CreateManyResolverArgs,
  ): Promise<CreateManyResolverArgs> {
    await this.dealRules.assertCreate(
      authContext.workspace.id,
      objectName,
      payload.data,
      payload.upsert === true,
    );

    return payload;
  }
}

@WorkspaceQueryHook('opportunity.updateOne')
export class OrbivaDealRulesUpdateOnePreQueryHook implements WorkspacePreQueryHookInstance {
  constructor(private readonly dealRules: OrbivaDealRulesService) {}

  async execute(
    authContext: WorkspaceAuthContext,
    objectName: string,
    payload: UpdateOneResolverArgs,
  ): Promise<UpdateOneResolverArgs> {
    await this.dealRules.assertUpdateOne(
      authContext.workspace.id,
      objectName,
      payload.id,
      payload.data,
    );

    return payload;
  }
}

@WorkspaceQueryHook('opportunity.updateMany')
export class OrbivaDealRulesUpdateManyPreQueryHook implements WorkspacePreQueryHookInstance {
  constructor(private readonly dealRules: OrbivaDealRulesService) {}

  async execute(
    authContext: WorkspaceAuthContext,
    objectName: string,
    payload: UpdateManyResolverArgs,
  ): Promise<UpdateManyResolverArgs> {
    await this.dealRules.assertUpdateMany(
      authContext.workspace.id,
      objectName,
      payload.filter,
      payload.data,
    );

    return payload;
  }
}

// Same handling, registered on the rule records of the orbiva-base app.
@WorkspaceQueryHook('dealRule.createOne')
export class OrbivaDealRuleRecordCreateOnePreQueryHook extends OrbivaDealRulesCreateOnePreQueryHook {}

@WorkspaceQueryHook('dealRule.createMany')
export class OrbivaDealRuleRecordCreateManyPreQueryHook extends OrbivaDealRulesCreateManyPreQueryHook {}

@WorkspaceQueryHook('dealRule.updateOne')
export class OrbivaDealRuleRecordUpdateOnePreQueryHook extends OrbivaDealRulesUpdateOnePreQueryHook {}

@WorkspaceQueryHook('dealRule.updateMany')
export class OrbivaDealRuleRecordUpdateManyPreQueryHook extends OrbivaDealRulesUpdateManyPreQueryHook {}
