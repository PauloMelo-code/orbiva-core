const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

// ponytail: fixed threshold, as on the approved board ("Parado há 3 dias" is already red);
// make it a per-workspace setting when an account asks for another one.
export const ORBIVA_DEAL_STALE_AFTER_DAYS = 3;

// Whole days an open deal has gone without any change, when that is long enough to warn
// about; null otherwise. `updatedAt` is loaded with every board card, so no extra query.
// Only edits of the deal itself count: a task or a message does not touch `updatedAt`.
export const getOrbivaDealStaleDays = ({
  objectNameSingular,
  dealStatus,
  updatedAt,
  now,
}: {
  objectNameSingular: string;
  dealStatus: unknown;
  updatedAt: unknown;
  now: Date;
}): number | null => {
  if (
    objectNameSingular !== 'opportunity' ||
    dealStatus === 'WON' ||
    dealStatus === 'LOST' ||
    typeof updatedAt !== 'string'
  ) {
    return null;
  }

  const updatedAtTime = Date.parse(updatedAt);

  if (Number.isNaN(updatedAtTime)) {
    return null;
  }

  const days = Math.floor((now.getTime() - updatedAtTime) / DAY_IN_MILLISECONDS);

  return days >= ORBIVA_DEAL_STALE_AFTER_DAYS ? days : null;
};
