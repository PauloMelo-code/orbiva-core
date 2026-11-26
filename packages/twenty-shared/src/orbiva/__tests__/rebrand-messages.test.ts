import {
  ORBIVA_KEEP_TWENTY_MESSAGE_IDS,
  rebrandMessages,
  rebrandMessagesFromEnv,
} from '../index';

describe('rebrandMessages', () => {
  it('replaces the whole word Twenty in string parts', () => {
    expect(
      rebrandMessages(
        {
          a: ['Welcome to Twenty'],
          b: "Read Twenty's user guide",
          c: ['Twenty works better with your team. Twenty!'],
        },
        'Orbiva',
      ),
    ).toEqual({
      a: ['Welcome to Orbiva'],
      b: "Read Orbiva's user guide",
      c: ['Orbiva works better with your team. Orbiva!'],
    });
  });

  it('keeps variables and their order', () => {
    expect(
      rebrandMessages(
        {
          a: ['Join ', ['name'], ' on Twenty'],
          b: [
            ['count', 'plural', { one: ['# Twenty seat'], other: ['# seats'] }],
            ' for Twenty',
          ],
        },
        'Orbiva',
      ),
    ).toEqual({
      a: ['Join ', ['name'], ' on Orbiva'],
      b: [
        ['count', 'plural', { one: ['# Orbiva seat'], other: ['# seats'] }],
        ' for Orbiva',
      ],
    });
  });

  it('does not rename a variable called Twenty', () => {
    expect(rebrandMessages({ a: [['Twenty'], ' Twenty'] }, 'Orbiva')).toEqual({
      a: [['Twenty'], ' Orbiva'],
    });
  });

  it('does not touch ids listed in keepIds', () => {
    expect(
      rebrandMessages(
        { kept: ['Add the Twenty MCP server'], changed: ['Twenty fields'] },
        'Orbiva',
        { keepIds: new Set(['kept']) },
      ),
    ).toEqual({
      kept: ['Add the Twenty MCP server'],
      changed: ['Orbiva fields'],
    });
  });

  it('keeps the default list of messages that name Twenty on purpose', () => {
    const [keptId] = [...ORBIVA_KEEP_TWENTY_MESSAGE_IDS];
    const messages = { [keptId]: ['Twenty Cloud'], other: ['Twenty Cloud'] };

    expect(rebrandMessages(messages, 'Orbiva')).toEqual({
      [keptId]: ['Twenty Cloud'],
      other: ['Orbiva Cloud'],
    });
  });

  it('does not touch twenty.com, docs.twenty.com or twenty-sdk', () => {
    const messages = {
      a: ['See https://docs.twenty.com/Twenty/start and twenty.com'],
      b: ['Install twenty-sdk and Twenty-SDK, then run twenty dev'],
      c: ['Twenty.com, Public Benefit Corporation'],
      d: ['Mail support@Twenty.com or visit www.Twenty.com'],
    };

    expect(rebrandMessages(messages, 'Orbiva')).toEqual(messages);
  });

  it('does not touch words that merely contain it', () => {
    const messages = { a: ['Twentyfold growth, TwentyCRM, myTwenty'] };

    expect(rebrandMessages(messages, 'Orbiva')).toEqual(messages);
  });

  it('treats a $ in the product name literally', () => {
    expect(rebrandMessages({ a: ['Welcome to Twenty'] }, "$&$'")).toEqual({
      a: ["Welcome to $&$'"],
    });
  });

  it('returns the same object when the product name is Twenty', () => {
    const messages = { a: ['Welcome to Twenty'] };

    expect(rebrandMessages(messages, 'Twenty')).toBe(messages);
  });
});

describe('rebrandMessagesFromEnv', () => {
  const originalProductName = process.env.ORBIVA_PRODUCT_NAME;

  afterEach(() => {
    if (originalProductName === undefined) {
      delete process.env.ORBIVA_PRODUCT_NAME;
    } else {
      process.env.ORBIVA_PRODUCT_NAME = originalProductName;
    }
  });

  it('uses ORBIVA_PRODUCT_NAME from the environment', () => {
    process.env.ORBIVA_PRODUCT_NAME = ' Ótica CRM ';

    expect(rebrandMessagesFromEnv({ a: ['Welcome to Twenty'] })).toEqual({
      a: ['Welcome to Ótica CRM'],
    });
  });

  it('leaves the messages unchanged when the variable is unset or blank', () => {
    const messages = { a: ['Welcome to Twenty'] };

    delete process.env.ORBIVA_PRODUCT_NAME;
    expect(rebrandMessagesFromEnv(messages)).toBe(messages);

    process.env.ORBIVA_PRODUCT_NAME = '  ';
    expect(rebrandMessagesFromEnv(messages)).toBe(messages);
  });
});
