// Quotes, backslashes and control characters could close the quoted name or inject headers.
const toDisplayName = (value: string | null | undefined): string | null => {
  // oxlint-disable-next-line no-control-regex
  const cleaned = (value ?? '').replace(/["\\\u0000-\u001f\u007f]/g, '').trim();

  return cleaned.length > 0 ? cleaned : null;
};

export const buildOrbivaEmailFrom = (input: {
  defaultName: string;
  defaultAddress: string;
  senderName?: string | null;
  replyTo?: string | null;
  personName?: string | null;
}): { from: string; replyTo?: string } => {
  const senderName =
    toDisplayName(input.senderName) ?? toDisplayName(input.defaultName) ?? '';
  const personName = toDisplayName(input.personName);
  const displayName =
    personName === null ? senderName : `${personName} (via ${senderName})`;

  return {
    from: `"${displayName}" <${input.defaultAddress}>`,
    ...(input.replyTo ? { replyTo: input.replyTo } : {}),
  };
};
