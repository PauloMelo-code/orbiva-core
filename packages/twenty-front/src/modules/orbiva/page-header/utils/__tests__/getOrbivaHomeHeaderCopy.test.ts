import { getOrbivaHomeHeaderCopy } from '@/orbiva/page-header/utils/getOrbivaHomeHeaderCopy';

describe('getOrbivaHomeHeaderCopy', () => {
  const at = (iso: string) => new Date(iso);

  it('greets by the hour of the given time zone', () => {
    const copy = (iso: string) =>
      getOrbivaHomeHeaderCopy({
        firstName: 'Beatriz',
        workspaceName: 'Ótica Aurora',
        now: at(iso),
        timeZone: 'America/Sao_Paulo',
      }).title;

    expect(copy('2026-12-05T12:00:00Z')).toBe('Bom dia, Beatriz');
    expect(copy('2026-12-05T17:00:00Z')).toBe('Boa tarde, Beatriz');
    expect(copy('2026-12-05T23:30:00Z')).toBe('Boa noite, Beatriz');
  });

  it('writes the date with the workspace, as on the board', () => {
    expect(
      getOrbivaHomeHeaderCopy({
        firstName: 'Beatriz',
        workspaceName: 'Ótica Aurora',
        now: at('2026-12-05T17:00:00Z'),
        timeZone: 'America/Sao_Paulo',
      }).subtitle,
    ).toBe('Sábado, 5 de dezembro · Ótica Aurora');
  });

  it('drops what it does not know', () => {
    expect(
      getOrbivaHomeHeaderCopy({
        firstName: ' ',
        workspaceName: null,
        now: at('2026-12-05T17:00:00Z'),
        timeZone: 'America/Sao_Paulo',
      }),
    ).toEqual({ title: 'Boa tarde', subtitle: 'Sábado, 5 de dezembro' });
  });
});
