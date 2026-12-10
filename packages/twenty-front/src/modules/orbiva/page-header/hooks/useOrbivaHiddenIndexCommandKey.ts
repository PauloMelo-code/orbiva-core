import { useIsOrbivaNewLeadOnIndex } from '@/orbiva/page-header/hooks/useIsOrbivaNewLeadOnIndex';
import { EngineComponentKey } from '~/generated-metadata/graphql';

// For PinnedCommandMenuItemButtons of the index header: Twenty's pinned "Criar" is left out
// where "Novo lead" (the same create action) takes its place.
export const useOrbivaHiddenIndexCommandKey = () =>
  useIsOrbivaNewLeadOnIndex() ? EngineComponentKey.CREATE_NEW_RECORD : undefined;
