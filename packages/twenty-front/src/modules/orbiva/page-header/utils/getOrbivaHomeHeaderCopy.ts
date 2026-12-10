const capitalize = (text: string) =>
  text.length === 0 ? text : text[0].toUpperCase() + text.slice(1);

// Header of Início on the board (Main.dc.html): "Boa tarde, Beatriz" over
// "Sábado, 5 de dezembro · Ótica Aurora". The hour and the date are read in the given time
// zone (the user's); the workspace name is left out when unknown.
export const getOrbivaHomeHeaderCopy = ({
  firstName,
  workspaceName,
  now,
  timeZone,
}: {
  firstName: string | null | undefined;
  workspaceName: string | null | undefined;
  now: Date;
  timeZone?: string;
}): { title: string; subtitle: string } => {
  // An unknown zone name makes Intl throw: fall back to the browser's zone.
  try {
    new Intl.DateTimeFormat('pt-BR', { timeZone });
  } catch {
    timeZone = undefined;
  }
  const hour = Number(
    new Intl.DateTimeFormat('pt-BR', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone,
    }).format(now),
  );
  const greeting =
    hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const name = (firstName ?? '').trim();
  const date = capitalize(
    new Intl.DateTimeFormat('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone,
    }).format(now),
  );
  const workspace = (workspaceName ?? '').trim();

  return {
    title: name === '' ? greeting : `${greeting}, ${name}`,
    subtitle: workspace === '' ? date : `${date} · ${workspace}`,
  };
};
