// Preview arithmetic for the order form, on integers only. The database computes the stored totals.
export function toScaled(value: string | number, decimals: number): bigint {
  const match = /^\s*(-?)(\d*)(?:[.,](\d*))?\s*$/.exec(String(value));
  if (!match) return 0n;
  const [, sign, whole, fraction = ""] = match;
  const padded = (fraction + "0".repeat(decimals + 1)).slice(0, decimals + 1);
  const scaled = (BigInt(whole || "0") * 10n ** BigInt(decimals + 1) + BigInt(padded) + 5n) / 10n;
  return sign ? -scaled : scaled;
}

const divRound = (a: bigint, b: bigint) => (a + b / 2n) / b;

export function orderTotals(input: {
  items: { quantity: string | number; unit_price: string | number }[];
  discount?: string | number; taxRate?: string | number; shipping?: string | number;
}) {
  const lines = input.items.map((i) => divRound(toScaled(i.quantity, 3) * toScaled(i.unit_price, 2), 1000n));
  const subtotal = lines.reduce((a, b) => a + b, 0n);
  const discount = toScaled(input.discount ?? 0, 2);
  const tax = divRound((subtotal - discount) * toScaled(input.taxRate ?? 0, 2), 10000n);
  const total = subtotal - discount + tax + toScaled(input.shipping ?? 0, 2);
  const out = (v: bigint) => Number(v) / 100;
  return { lines: lines.map(out), subtotal: out(subtotal), discount: out(discount), tax: out(tax), total: out(total) };
}
