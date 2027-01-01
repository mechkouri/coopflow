/** What still has to be produced: open demand plus the safety stock, minus what is on hand or already planned. */
export type PlanProduct = { id: string; name: string; sku: string; unit: string; threshold: number };
type Quantity = { product_id: string; quantity: number };

const total = (rows: Quantity[]) => rows.reduce((sum, r) => sum.set(r.product_id, (sum.get(r.product_id) ?? 0) + Number(r.quantity)), new Map<string, number>());
const round = (n: number) => Math.round(n * 1000) / 1000;

export function productionPlan(products: PlanProduct[], demand: Quantity[], stock: Quantity[], incoming: Quantity[]) {
  const [wanted, held, coming] = [total(demand), total(stock), total(incoming)];
  return products
    .map((p) => {
      const open = round(wanted.get(p.id) ?? 0), onHand = round(held.get(p.id) ?? 0), planned = round(coming.get(p.id) ?? 0);
      return { ...p, open, onHand, planned, toMake: Math.max(0, round(open + Number(p.threshold) - onHand - planned)) };
    })
    .filter((row) => row.toMake > 0)
    .sort((a, b) => b.open - a.open || b.toMake - a.toMake);
}
