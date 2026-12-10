// When the next step is due, as the board writes it ("hoje, 14h30", "amanhã, 10h",
// "20/12, 9h"), in the given time zone. Only the date is stored (orbiva-base nextStepAt), so
// the card shows when, not what. null for a missing or invalid date.
export const formatOrbivaNextStep = ({
  nextStepAt,
  now,
  timeZone,
}: {
  nextStepAt: unknown;
  now: Date;
  timeZone?: string;
}): string | null => {
  if (typeof nextStepAt !== 'string' || nextStepAt === '') {
    return null;
  }

  const due = new Date(nextStepAt);

  if (Number.isNaN(due.getTime())) {
    return null;
  }

  let zone = timeZone;

  try {
    new Intl.DateTimeFormat('pt-BR', { timeZone: zone });
  } catch {
    zone = undefined;
  }

  const dayKey = (date: Date) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('pt-BR', {
      timeZone: zone,
      day: '2-digit',
      month: '2-digit',
      hour: 'numeric',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(due)
      .map((part) => [part.type, part.value]),
  );
  const time =
    parts.minute === '00'
      ? `${Number(parts.hour)}h`
      : `${Number(parts.hour)}h${parts.minute}`;
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const day =
    dayKey(due) === dayKey(now)
      ? 'hoje'
      : dayKey(due) === dayKey(tomorrow)
        ? 'amanhã'
        : `${parts.day}/${parts.month}`;

  return `${day}, ${time}`;
};
