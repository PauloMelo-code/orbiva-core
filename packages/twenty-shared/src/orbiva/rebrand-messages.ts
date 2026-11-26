import { ORBIVA_KEEP_TWENTY_MESSAGE_IDS } from './keep-twenty-message-ids';

const UPSTREAM_PRODUCT_NAME = 'Twenty';

// Not when glued to a domain, an e-mail or a path (Twenty.com, docs.Twenty.com, support@Twenty.com);
// compounds of other locales are replaced (Twenty-Logo, Twenty:s). Lowercase twenty-sdk never matches.
// Glued suffixes (Twentyn, Twentyä) stay as they are: accepted limitation.
const PRODUCT_NAME_PATTERN =
  /(?<![.\-_/@:\p{L}\p{N}_])Twenty(?![\p{L}\p{N}_]|[._/@][\p{L}\p{N}_])/gu;
const URL_PATTERN = /(https?:\/\/\S+)/;

const rebrandText = (text: string, productName: string): string =>
  text
    .split(URL_PATTERN)
    .map((segment, index) =>
      // split() with a capturing group puts the URLs at odd indexes.
      index % 2 === 1
        ? segment
        : segment.replace(PRODUCT_NAME_PATTERN, () => productName),
    )
    .join('');

// Compiled lingui message: a string, or an array of text parts and placeholders
// such as ["name"] or ["count", "plural", { one: [...], other: [...] }].
const rebrandMessage = (message: unknown, productName: string): unknown => {
  if (typeof message === 'string') {
    return rebrandText(message, productName);
  }

  if (!Array.isArray(message)) {
    return message;
  }

  return message.map((part) => {
    if (typeof part === 'string') {
      return rebrandText(part, productName);
    }

    if (!Array.isArray(part)) {
      return part;
    }

    // Placeholder: keep its name and format, rebrand only the texts of its options.
    return part.map((element, index) =>
      index >= 2 && typeof element === 'object' && element !== null
        ? Object.fromEntries(
            Object.entries(element).map(([option, optionMessage]) => [
              option,
              rebrandMessage(optionMessage, productName),
            ]),
          )
        : element,
    );
  });
};

// keepIds defaults to the messages that name Twenty on purpose.
export const rebrandMessages = <T extends Record<string, unknown>>(
  messages: T,
  productName: string,
  options?: { keepIds?: ReadonlySet<string> },
): T => {
  if (productName === UPSTREAM_PRODUCT_NAME) {
    return messages;
  }

  const keepIds = options?.keepIds ?? ORBIVA_KEEP_TWENTY_MESSAGE_IDS;

  return Object.fromEntries(
    Object.entries(messages).map(([id, message]) => [
      id,
      keepIds.has(id) ? message : rebrandMessage(message, productName),
    ]),
  ) as T;
};

// Server side (twenty-server, twenty-emails): the name comes from ORBIVA_PRODUCT_NAME.
export const rebrandMessagesFromEnv = <T extends Record<string, unknown>>(
  messages: T,
): T => {
  const productName =
    typeof process === 'undefined'
      ? undefined
      : process.env.ORBIVA_PRODUCT_NAME?.trim();

  return productName ? rebrandMessages(messages, productName) : messages;
};
