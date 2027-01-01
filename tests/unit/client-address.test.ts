import { describe, expect, it } from "vitest";
import { clientAddress } from "@/lib/utils/client-address";

const from = (h: Record<string, string>) => new Headers(h);

describe("clientAddress", () => {
  it("ignores addresses the sender wrote", () => {
    const h = from({ "x-forwarded-for": "1.1.1.1", "x-coopflow-client": "2.2.2.2", "cf-connecting-ip": "9.9.9.9" });
    expect(clientAddress(h, "secret")).toBe("9.9.9.9");
  });

  it("ignores a forwarded address with a wrong or unconfigured key", () => {
    const h = from({ "x-coopflow-key": "guess", "x-coopflow-client": "2.2.2.2", "cf-connecting-ip": "9.9.9.9" });
    expect(clientAddress(h, "secret")).toBe("9.9.9.9");
    expect(clientAddress(h, undefined)).toBe("9.9.9.9");
  });

  it("believes the forwarder that holds the key", () => {
    const h = from({ "x-coopflow-key": "secret", "x-coopflow-client": "2.2.2.2", "cf-connecting-ip": "9.9.9.9" });
    expect(clientAddress(h, "secret")).toBe("2.2.2.2");
  });
});
