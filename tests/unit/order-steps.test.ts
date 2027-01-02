import { describe, expect, it } from "vitest";
import { isLateOrder, nextOrderStep, orderStatuses, orderTransitions } from "@/lib/validations/options";

describe("order steps", () => {
  it("only offers a next step the database allows, and one for every open order", () => {
    for (const status of orderStatuses) {
      const next = nextOrderStep[status];
      if (next) expect(orderTransitions[status]).toContain(next);
      else expect(orderTransitions[status]).toEqual([]);
    }
  });
  it("marks an order late only after its day, while the goods have not left", () => {
    expect(isLateOrder("confirmed", "2027-01-01", "2027-01-02")).toBe(true);
    expect(isLateOrder("confirmed", "2027-01-02", "2027-01-02")).toBe(false);
    expect(isLateOrder("shipped", "2027-01-01", "2027-01-02")).toBe(false);
    expect(isLateOrder("draft", null, "2027-01-02")).toBe(false);
  });
});
