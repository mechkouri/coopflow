import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createDb } from "./db";

describe("demo seed", () => {
  it("loads twice without duplicates and is visible through the public functions only", async () => {
    const db = await createDb();
    const seed = readFileSync("supabase/seed.sql", "utf8");
    await db.pg.exec(seed);
    await db.pg.exec(seed);
    const catalog = await db.value<{ products: unknown[] }>(null, "select get_public_catalog('tazart-cooperative')");
    expect(catalog.products).toHaveLength(6);
    const { rows } = await db.pg.query<{ n: number; token: string }>("select (select count(*)::int from orders) n, token from batch_publications");
    expect(rows[0].n).toBe(7);
    expect(await db.value(null, "select get_public_trace($1)", [rows[0].token])).not.toBeNull();
    await expect(db.as(null, "select * from buyers")).rejects.toThrow(/permission denied/);
  });
});
