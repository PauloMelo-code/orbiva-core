const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Funnel card title (Leads.dc.html): the contact's name, with the deal name under it. When the
// deal name starts with the contact's name ("Lívia Prado - lente com filtro") only the rest is
// shown under it; without a contact the deal name is the title.
export const getOrbivaDealCardTitle = ({
  dealName,
  personName,
}: {
  dealName: string;
  personName: string;
}): { title: string; subtitle: string | null } => {
  const deal = dealName.trim();
  const person = personName.trim();

  if (person === '') {
    return { title: deal, subtitle: null };
  }

  const rest = deal
    .replace(new RegExp(`^${escapeRegExp(person)}\\s*[-–—·:|]?\\s*`, 'i'), '')
    .trim();

  return {
    title: person,
    subtitle: rest === '' || rest.toLowerCase() === person.toLowerCase() ? null : rest,
  };
};

// Full name of a record's FULL_NAME value, '' when missing.
export const getOrbivaFullName = (value: unknown): string => {
  const name = value as { firstName?: unknown; lastName?: unknown } | null;

  return [name?.firstName, name?.lastName]
    .filter((part): part is string => typeof part === 'string')
    .join(' ')
    .trim();
};
