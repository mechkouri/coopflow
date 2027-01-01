/** Adds money per currency in integer cents; currencies are never mixed or converted. */
export function sumByCurrency(rows: { currency: string | null; value: number | null }[]) {
  const cents = new Map<string, number>();
  for (const { currency, value } of rows) {
    if (currency) cents.set(currency, (cents.get(currency) ?? 0) + Math.round(Number(value ?? 0) * 100));
  }
  return [...cents].map(([currency, total]) => ({ currency, total: total / 100 }));
}

/** Cost of one unit and what is left of the wholesale price. */
export function margin(price: number, costs: number[]) {
  const cost = costs.reduce((sum, c) => sum + Math.round(Number(c) * 100), 0);
  const left = Math.round(Number(price) * 100) - cost;
  return { cost: cost / 100, left: left / 100, percent: price > 0 ? Math.round((left / Math.round(price * 100)) * 100) : 0 };
}
