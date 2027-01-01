import { describe, expect, it } from "vitest";
import { productionPlan } from "@/features/production/plan";
import { whatsappLink } from "@/lib/utils/whatsapp";
import { margin, sumByCurrency } from "@/lib/utils/sum";

const product = (id: string, threshold = 0) => ({ id, name: id, sku: id, unit: "pcs", threshold });
const q = (product_id: string, quantity: number) => ({ product_id, quantity });

describe("productionPlan", () => {
  it("subtracts stock and planned batches from open orders plus safety stock", () => {
    const [row] = productionPlan([product("a", 10)], [q("a", 30), q("a", 20)], [q("a", 15)], [q("a", 5)]);
    expect(row).toMatchObject({ open: 50, onHand: 15, planned: 5, toMake: 40 });
  });
  it("omits covered products and keeps three-decimal quantities exact", () => {
    expect(productionPlan([product("a")], [q("a", 0.1), q("a", 0.2)], [q("a", 0.3)], [])).toEqual([]);
  });
  it("lists products with open orders first", () => {
    expect(productionPlan([product("low", 99), product("ordered")], [q("ordered", 1)], [], []).map((r) => r.id)).toEqual(["ordered", "low"]);
  });
});

describe("whatsappLink", () => {
  const number = (phone: string, country?: string) => new URL(whatsappLink("hi", phone, country)).pathname.slice(1);
  it("uses international numbers and Moroccan local ones", () => {
    expect(number("+212 6 12 34 56 78")).toBe("212612345678");
    expect(number("00212612345678")).toBe("212612345678");
    expect(number("0612345678", "MA")).toBe("212612345678");
    expect(number("+33 (0)6 12 34 56 78")).toBe("33612345678");
  });
  it("leaves the contact to the user when the country code is unknown", () => {
    expect(number("0612345678", "FR")).toBe("");
    expect(number("12")).toBe("");
  });
  it("encodes the message", () => {
    expect(whatsappLink("a & b")).toBe("https://wa.me/?text=a%20%26%20b");
  });
});

describe("money helpers", () => {
  it("adds per currency without float drift", () => {
    expect(sumByCurrency([{ currency: "MAD", value: 0.1 }, { currency: "MAD", value: 0.2 }, { currency: "EUR", value: 5 }])).toEqual([{ currency: "MAD", total: 0.3 }, { currency: "EUR", total: 5 }]);
  });
  it("shows what a price leaves after costs, including a loss", () => {
    expect(margin(100, [60, 10.5, 9.5, 0])).toEqual({ cost: 80, left: 20, percent: 20 });
    expect(margin(50, [60])).toMatchObject({ left: -10, percent: -20 });
  });
});
