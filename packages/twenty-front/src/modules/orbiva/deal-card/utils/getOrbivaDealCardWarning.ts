import { getOrbivaDealStaleDays } from '@/orbiva/deal-card/utils/getOrbivaDealStaleDays';

// One line under a funnel card, or null. "Sem próximo passo" comes first and, when the deal is
// also stale, carries the days: "Sem próximo passo · parado há 6 dias".
// `nextStepAt` (orbiva-base) is null when the deal has no open future task, undefined when the
// card did not load it; only an open deal (`dealStatus` loaded as OPEN) gets that warning.
export const getOrbivaDealCardWarning = ({
  objectNameSingular,
  dealStatus,
  updatedAt,
  nextStepAt,
  now,
}: {
  objectNameSingular: string;
  dealStatus: unknown;
  updatedAt: unknown;
  nextStepAt: unknown;
  now: Date;
}): string | null => {
  const staleDays = getOrbivaDealStaleDays({
    objectNameSingular,
    dealStatus,
    updatedAt,
    now,
  });
  const hasNoNextStep =
    objectNameSingular === 'opportunity' &&
    dealStatus === 'OPEN' &&
    nextStepAt === null;

  if (hasNoNextStep) {
    return staleDays === null
      ? 'Sem próximo passo'
      : `Sem próximo passo · parado há ${staleDays} dias`;
  }

  return staleDays === null ? null : `Parado há ${staleDays} dias`;
};
