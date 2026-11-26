// No control characters (header injection) and none of <>" (they would break "Name" <address>).
// oxlint-disable-next-line no-control-regex
export const EMAIL_SENDER_NAME_PATTERN = /^[^\u0000-\u001f\u007f<>"]{1,60}$/;

export const isEmailSenderName = (value: unknown): value is string =>
  typeof value === 'string' && EMAIL_SENDER_NAME_PATTERN.test(value);
