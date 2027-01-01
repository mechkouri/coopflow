import { describe, expect, it } from "vitest";
import { bestBeforeState, todayIn } from "@/lib/utils/best-before";

describe("best-before state", () => {
  it("treats the date itself as still good", () => expect(bestBeforeState("2027-01-01", "2027-01-01")).toEqual({ days: 0, state: "expiring" }));
  it("is expired the day after", () => expect(bestBeforeState("2026-12-31", "2027-01-01").state).toBe("expired"));
  it("warns 60 days ahead and not earlier", () => {
    expect(bestBeforeState("2027-03-02", "2027-01-01").state).toBe("expiring");
    expect(bestBeforeState("2027-03-03", "2027-01-01").state).toBe("fresh");
  });
  it("gives a calendar date", () => expect(todayIn("Africa/Casablanca")).toMatch(/^\d{4}-\d{2}-\d{2}$/));
});
