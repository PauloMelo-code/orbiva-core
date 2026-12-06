import { Module } from '@nestjs/common';

import { OrbivaDealRulesService } from 'src/engine/core-modules/orbiva/deal-rules/orbiva-deal-rules.service';
import {
  OrbivaDealRuleRecordCreateManyPreQueryHook,
  OrbivaDealRuleRecordCreateOnePreQueryHook,
  OrbivaDealRuleRecordUpdateManyPreQueryHook,
  OrbivaDealRuleRecordUpdateOnePreQueryHook,
  OrbivaDealRulesCreateManyPreQueryHook,
  OrbivaDealRulesCreateOnePreQueryHook,
  OrbivaDealRulesDeleteManyPreQueryHook,
  OrbivaDealRulesDeleteOnePreQueryHook,
  OrbivaDealRulesDestroyManyPreQueryHook,
  OrbivaDealRulesDestroyOnePreQueryHook,
  OrbivaDealRulesUpdateManyPreQueryHook,
  OrbivaDealRulesUpdateOnePreQueryHook,
} from 'src/engine/core-modules/orbiva/deal-rules/orbiva-deal-rules.pre-query.hooks';
import { WorkspaceCacheModule } from 'src/engine/workspace-cache/workspace-cache.module';

// The hooks are found by the WorkspaceQueryHookExplorer among all Nest providers.
@Module({
  imports: [WorkspaceCacheModule],
  providers: [
    OrbivaDealRulesService,
    OrbivaDealRulesCreateOnePreQueryHook,
    OrbivaDealRulesCreateManyPreQueryHook,
    OrbivaDealRulesUpdateOnePreQueryHook,
    OrbivaDealRulesUpdateManyPreQueryHook,
    OrbivaDealRulesDeleteOnePreQueryHook,
    OrbivaDealRulesDeleteManyPreQueryHook,
    OrbivaDealRulesDestroyOnePreQueryHook,
    OrbivaDealRulesDestroyManyPreQueryHook,
    OrbivaDealRuleRecordCreateOnePreQueryHook,
    OrbivaDealRuleRecordCreateManyPreQueryHook,
    OrbivaDealRuleRecordUpdateOnePreQueryHook,
    OrbivaDealRuleRecordUpdateManyPreQueryHook,
  ],
})
export class OrbivaDealRulesModule {}
