// tel: link of a PHONES value (primary number with its calling code), or null without one.
export const getOrbivaPhoneHref = (phones: unknown): string | null => {
  const value = phones as {
    primaryPhoneNumber?: unknown;
    primaryPhoneCallingCode?: unknown;
  } | null;
  const number =
    typeof value?.primaryPhoneNumber === 'string'
      ? value.primaryPhoneNumber.replace(/[^\d]/g, '')
      : '';

  if (number === '') {
    return null;
  }

  const callingCode =
    typeof value?.primaryPhoneCallingCode === 'string'
      ? value.primaryPhoneCallingCode.replace(/[^\d]/g, '')
      : '';

  return `tel:${callingCode === '' ? '' : `+${callingCode}`}${number}`;
};
