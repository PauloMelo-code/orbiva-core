// Money as the board writes it: "R$ 4.130" (pt-BR, no cents). Amounts come in micros, as the
// API sums them; the currency is the deal amount's, BRL when unknown or invalid.
export const formatOrbivaMoney = (
  amountMicros: number,
  currencyCode?: string | null,
): string => {
  const amount = amountMicros / 1_000_000;
  const currency = (currencyCode ?? '').replace(/'/g, '').trim() || 'BRL';

  try {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      maximumFractionDigits: 0,
    }).format(amount);
  }
};

// "1 lead" / "7 leads".
export const formatOrbivaLeadCount = (count: number): string =>
  count === 1 ? '1 lead' : `${count} leads`;
