import { t } from '@lingui/core/macro';

// Filter chips of a yes/no field read "Sim" / "Não" ("Cancelada: Não") instead of the raw
// value a saved view keeps ("false"). null for anything else, so the caller keeps its value.
export const getOrbivaBooleanFilterDisplayValue = (
  value: string | null | undefined,
): string | null => {
  const normalized = value?.trim().toLowerCase();

  if (normalized === 'true') {
    return t`Yes`;
  }

  if (normalized === 'false') {
    return t`No`;
  }

  return null;
};
