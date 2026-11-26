import { buildOrbivaEmailFrom } from 'src/engine/core-modules/orbiva/branding/utils/build-orbiva-email-from.util';

const DEFAULTS = {
  defaultName: 'Orbiva CRM',
  defaultAddress: 'noreply@agency.test',
};

describe('buildOrbivaEmailFrom', () => {
  it('uses the instance default without a workspace brand', () => {
    expect(buildOrbivaEmailFrom(DEFAULTS)).toEqual({
      from: '"Orbiva CRM" <noreply@agency.test>',
    });
  });

  it('uses the workspace sender name when there is one', () => {
    expect(
      buildOrbivaEmailFrom({ ...DEFAULTS, senderName: 'Ótica X' }),
    ).toEqual({ from: '"Ótica X" <noreply@agency.test>' });
  });

  it('names the person via the workspace sender name or the default', () => {
    expect(
      buildOrbivaEmailFrom({
        ...DEFAULTS,
        senderName: 'Ótica X',
        personName: 'Ana',
      }).from,
    ).toBe('"Ana (via Ótica X)" <noreply@agency.test>');
    expect(
      buildOrbivaEmailFrom({ ...DEFAULTS, personName: ' Ana Souza ' }).from,
    ).toBe('"Ana Souza (via Orbiva CRM)" <noreply@agency.test>');
  });

  it('falls back to the sender name alone when the person name is blank', () => {
    expect(
      buildOrbivaEmailFrom({ ...DEFAULTS, senderName: 'Ótica X', personName: '  ' })
        .from,
    ).toBe('"Ótica X" <noreply@agency.test>');
  });

  it('sets replyTo only when it is defined', () => {
    expect(
      buildOrbivaEmailFrom({ ...DEFAULTS, replyTo: 'contato@otica.test' }),
    ).toEqual({
      from: '"Orbiva CRM" <noreply@agency.test>',
      replyTo: 'contato@otica.test',
    });
    expect(buildOrbivaEmailFrom({ ...DEFAULTS, replyTo: null })).not.toHaveProperty(
      'replyTo',
    );
  });

  it('strips quotes, backslashes and line breaks from the displayed name', () => {
    expect(
      buildOrbivaEmailFrom({
        ...DEFAULTS,
        senderName: 'Ótica "X"\r\nBcc: victim@test',
        personName: 'Ana\\"',
      }).from,
    ).toBe('"Ana (via Ótica XBcc: victim@test)" <noreply@agency.test>');
  });

  it('never mentions Twenty when the default name does not', () => {
    const results = [
      buildOrbivaEmailFrom(DEFAULTS),
      buildOrbivaEmailFrom({ ...DEFAULTS, personName: 'Ana' }),
      buildOrbivaEmailFrom({ ...DEFAULTS, senderName: 'X', personName: 'Ana' }),
    ];

    results.forEach(({ from }) => expect(from).not.toMatch(/twenty/i));
  });
});
