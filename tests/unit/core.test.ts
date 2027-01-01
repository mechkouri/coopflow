import { describe, expect, it } from "vitest";
import { can, roles } from "@/lib/permissions";
import { sniffFile } from "@/lib/utils/files";
import { toCsv } from "@/lib/utils/csv";
import { orderTotals, toScaled } from "@/lib/utils/money";
import { decimal, optionalUrl } from "@/lib/validations/common";
import { loginSchema, resetSchema, safeNext } from "@/features/auth/schemas";
import { resolveRange } from "@/features/analytics/range";

describe("money", () => {
  it("scales decimal strings without floating point", () => {
    expect(toScaled("0.1", 2)).toBe(10n);
    expect(toScaled("1,005", 2)).toBe(101n);
    expect(toScaled("abc", 2)).toBe(0n);
  });
  it("computes line, discount, tax and shipping totals", () => {
    const totals = orderTotals({ items: [{ quantity: "3", unit_price: "0.10" }, { quantity: "2.5", unit_price: "19.99" }], discount: "0.28", taxRate: "20", shipping: "15" });
    expect(totals).toEqual({ lines: [0.3, 49.98], subtotal: 50.28, discount: 0.28, tax: 10, total: 75 });
  });
});

describe("csv export", () => {
  it("quotes separators and neutralises spreadsheet formulas", () => {
    const csv = toCsv(["a", "b"], [['=HYPERLINK("x")', "one,two"], [-5, null]]);
    expect(csv).toContain(`"'=HYPERLINK(""x"")","one,two"`);
    expect(csv).toContain("\r\n-5,\r\n"); // real negative numbers are left as numbers
    expect(csv.startsWith("\uFEFF")).toBe(true);
  });
});

describe("permissions", () => {
  it("gives viewers no write access and only owners and admins team control", () => {
    for (const p of ["products.write", "orders.write", "production.write", "inventory.write", "team.manage"] as const) expect(can("viewer", p)).toBe(false);
    expect(roles.filter((r) => can(r, "team.manage"))).toEqual(["owner", "admin"]);
    expect(can("sales", "inventory.write")).toBe(false);
  });
});

describe("input validation", () => {
  it("only accepts same-site redirect targets", () => {
    expect(safeNext("/orders/1")).toBe("/orders/1");
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", undefined])
      expect(safeNext(bad)).toBe("/dashboard");
  });
  it("normalises email and decimal input", () => {
    expect(loginSchema.parse({ email: "  A@Example.COM ", password: "x" }).email).toBe("a@example.com");
    expect(decimal(2).parse("12,5")).toBe("12.5");
    expect(decimal(2).safeParse("1.234").success).toBe(false);
    expect(decimal(3, { positive: true }).safeParse("0").success).toBe(false);
  });
  it("rejects non-web links and mismatched passwords", () => {
    expect(optionalUrl.safeParse("javascript:alert(1)").success).toBe(false);
    expect(resetSchema.safeParse({ password: "a-long-password", confirm: "another-password" }).success).toBe(false);
  });
  it("identifies files by content", () => {
    expect(sniffFile(new Uint8Array([0xff, 0xd8, 0xff, 0x00]))?.mime).toBe("image/jpeg");
    expect(sniffFile(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
});

describe("date ranges", () => {
  const now = new Date("2027-03-10T23:30:00Z");
  it("uses the cooperative's calendar day", () => {
    expect(resolveRange({ range: "7" }, "Asia/Tokyo", now)).toEqual({ range: "7", from: "2027-03-05", to: "2027-03-11" });
    expect(resolveRange({ range: "year" }, "UTC", now)).toMatchObject({ from: "2027-01-01", to: "2027-03-10" });
  });
  it("orders a custom range and ignores bad input", () => {
    expect(resolveRange({ range: "custom", from: "2027-02-10", to: "2027-01-01" }, "UTC", now)).toMatchObject({ from: "2027-01-01", to: "2027-02-10" });
    expect(resolveRange({ range: "custom", from: "x" }, "UTC", now)).toMatchObject({ from: "2027-02-09" });
  });
});
