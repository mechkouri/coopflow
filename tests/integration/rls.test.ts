import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDb, type Db } from "./db";

let db: Db;
const u = {} as Record<"owner" | "admin" | "sales" | "production" | "inventory" | "viewer" | "outsider", string>;
let orgA: string, orgB: string, productA: string, productB: string, buyerA: string, locationA: string;

async function join(org: string, userId: string, role: string) {
  await db.pg.query("insert into public.memberships (organization_id, user_id, role) values ($1,$2,$3)", [org, userId, role]);
}
async function newProduct(userId: string, org: string, sku: string) {
  return db.value(userId, "insert into public.products (organization_id, name, sku, wholesale_price, unit, low_stock_threshold) values ($1,$2,$3,320.50,'l',5) returning id", [org, `Product ${sku}`, sku]);
}
const stock = (product: string) => db.value<string>(u.owner, "select quantity::text from public.product_stock where product_id = $1", [product]);

beforeAll(async () => {
  db = await createDb();
  for (const role of ["owner", "admin", "sales", "production", "inventory", "viewer", "outsider"] as const) {
    u[role] = await db.user(`${role}@example.test`);
  }
  orgA = await db.value(u.owner, "select public.create_organization($1)", [{ name: "Coopérative Alpha" }]);
  orgB = await db.value(u.outsider, "select public.create_organization($1)", [{ name: "Beta" }]);
  for (const role of ["admin", "sales", "production", "inventory", "viewer"] as const) await join(orgA, u[role], role);
  productA = await newProduct(u.owner, orgA, "A-1");
  productB = await newProduct(u.outsider, orgB, "B-1");
  buyerA = await db.value(u.sales, "insert into public.buyers (organization_id, company_name, email) values ($1,'Buyer A','a@buyer.test') returning id", [orgA]);
  locationA = await db.value(u.owner, "select id from public.inventory_locations where organization_id = $1", [orgA]);
}, 60_000);

describe("privileges", () => {
  it("gives anonymous users no table access at all", async () => {
    const tables = await db.pg.query<{ tablename: string }>("select tablename from pg_tables where schemaname = 'public'");
    for (const { tablename } of tables.rows) {
      await expect(db.as(null, `select * from public.${tablename}`), tablename).rejects.toThrow(/permission denied/);
    }
    await expect(db.as(null, "select * from public.product_stock")).rejects.toThrow(/permission denied/);
    await expect(db.as(null, "select public.create_organization('{}')")).rejects.toThrow(/permission denied/);
  });

  it("has row level security on every public table", async () => {
    const rows = await db.pg.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
    expect(rows.rows).toEqual([]);
  });
});

describe("tenant isolation", () => {
  it("creates a slug without accents", async () => {
    expect(await db.value(u.owner, "select slug from public.organizations where id = $1", [orgA])).toBe("cooperative-alpha");
  });

  it("hides another cooperative's rows, even when asked for by id", async () => {
    expect(await db.as(u.outsider, "select * from public.products where id = $1", [productA])).toHaveLength(0);
    expect(await db.as(u.outsider, "select * from public.buyers")).toHaveLength(0);
    expect(await db.as(u.outsider, "select * from public.organizations where id = $1", [orgA])).toHaveLength(0);
    expect(await db.as(u.outsider, "select * from public.profiles where id = $1", [u.owner])).toHaveLength(0);
  });

  it("blocks writes into another cooperative", async () => {
    await expect(newProduct(u.outsider, orgA, "X-1")).rejects.toThrow(/row-level security/);
    expect(await db.as(u.outsider, "update public.products set name = 'hacked' where id = $1 returning id", [productA])).toHaveLength(0);
    await expect(db.as(u.outsider, "select public.save_order($1, null, $2)", [orgA, {}])).rejects.toThrow(/forbidden/);
    await expect(db.as(u.outsider, "select public.record_movement($1,$2,$3,'entry',1,'',$4)", [orgA, productA, locationA, randomUUID()])).rejects.toThrow(/forbidden/);
  });

  it("cannot reference another cooperative's product from an order", async () => {
    await expect(db.as(u.sales, "select public.save_order($1, null, $2)", [orgA, { buyer_id: buyerA, currency: "MAD", items: [{ product_id: productB, quantity: 1, unit_price: 1 }] }])).rejects.toThrow(/product_not_found/);
  });

  it("cannot move a row to another organization", async () => {
    await join(orgB, u.sales, "sales");
    await expect(db.as(u.sales, "update public.products set organization_id = $1 where id = $2", [orgB, productA])).rejects.toThrow(/organization_immutable/);
    await db.pg.query("delete from public.memberships where organization_id = $1 and user_id = $2", [orgB, u.sales]);
  });

  it("protects storage folders", async () => {
    await expect(db.as(u.outsider, "insert into storage.objects (bucket_id, name) values ('media', $1)", [`${orgA}/x.jpg`])).rejects.toThrow(/row-level security/);
    await db.as(u.owner, "insert into storage.objects (bucket_id, name) values ('media', $1)", [`${orgA}/x.jpg`]);
  });
});

describe("roles", () => {
  it("lets viewers read but not write", async () => {
    expect(await db.as(u.viewer, "select * from public.products")).toHaveLength(1);
    await expect(newProduct(u.viewer, orgA, "V-1")).rejects.toThrow(/row-level security/);
    await expect(db.as(u.viewer, "select public.save_batch($1, null, $2)", [orgA, { product_id: productA, planned_quantity: 1 }])).rejects.toThrow(/forbidden/);
  });

  it("does not allow direct writes to ledger, orders or memberships", async () => {
    for (const sql of [
      "update public.stock_levels set quantity = 999",
      "delete from public.inventory_movements",
      "update public.orders set total = 0",
      "update public.memberships set role = 'owner'",
      "insert into public.notifications (organization_id, user_id, type, dedupe_key) values (gen_random_uuid(), gen_random_uuid(), 'x', 'x')",
    ]) {
      await expect(db.as(u.owner, sql), sql).rejects.toThrow(/permission denied/);
    }
  });

  it("protects ownership", async () => {
    await expect(db.as(u.admin, "select public.update_member_role($1,$2,'owner')", [orgA, u.admin])).rejects.toThrow(/forbidden/);
    await expect(db.as(u.admin, "select public.remove_member($1,$2)", [orgA, u.owner])).rejects.toThrow(/forbidden/);
    await expect(db.as(u.owner, "select public.update_member_role($1,$2,'admin')", [orgA, u.owner])).rejects.toThrow(/last_owner/);
    await expect(db.as(u.sales, "select public.update_member_role($1,$2,'admin')", [orgA, u.viewer])).rejects.toThrow(/forbidden/);
  });

  it("accepts an invitation only for the invited email", async () => {
    const token = await db.value(u.owner, "select public.create_invitation($1,'New@Example.test','sales')", [orgA]);
    const wrong = await db.user("wrong@example.test");
    await expect(db.as(wrong, "select public.accept_invitation($1)", [token])).rejects.toThrow(/invitation_email_mismatch/);
    const invited = await db.user("new@example.test");
    expect(await db.value(invited, "select public.accept_invitation($1)", [token])).toBe(orgA);
    await expect(db.as(invited, "select public.accept_invitation($1)", [token])).rejects.toThrow(/invitation_invalid/);
    await expect(db.as(u.owner, "select token_hash from public.invitations")).rejects.toThrow(/permission denied/);
  });
});

describe("orders, production and stock", () => {
  let order: string, batch: string;

  it("computes totals in the database", async () => {
    order = await db.value(u.sales, "select public.save_order($1, null, $2)", [orgA, {
      buyer_id: buyerA, currency: "MAD", discount_amount: "0.50", tax_rate: "20", shipping_amount: "10",
      items: [{ product_id: productA, quantity: "3", unit_price: "0.10" }, { product_id: productA, quantity: "2", unit_price: "320.50" }],
    }]);
    const [row] = await db.as<Record<string, string>>(u.sales, "select number, subtotal::text, tax_total::text, total::text from public.orders where id = $1", [order]);
    expect(row).toMatchObject({ subtotal: "641.30", tax_total: "128.16", total: "778.96" });
    expect(row.number).toMatch(/^ORD-\d{4}-001$/);
  });

  it("enforces the status workflow and stock availability", async () => {
    await expect(db.as(u.sales, "select public.set_order_status($1,'delivered')", [order])).rejects.toThrow(/invalid_transition/);
    await db.as(u.sales, "select public.set_order_status($1,'confirmed')", [order]);
    await db.as(u.sales, "select public.set_order_status($1,'ready')", [order]);
    await expect(db.as(u.sales, "select public.set_order_status($1,'shipped')", [order])).rejects.toThrow(/insufficient_stock/);
    expect(await db.value(u.sales, "select status from public.orders where id = $1", [order])).toBe("ready");
  });

  it("adds finished production to stock exactly once", async () => {
    batch = await db.value(u.production, "select public.save_batch($1, null, $2)", [orgA, { product_id: productA, planned_quantity: 20, order_id: order }]);
    await expect(db.as(u.production, "select public.set_batch_status($1,'completed')", [batch])).rejects.toThrow(/invalid_transition/);
    await db.as(u.production, "select public.set_batch_status($1,'in_progress')", [batch]);
    await db.as(u.production, "select public.update_batch_progress($1, 18, 2)", [batch]);
    await db.as(u.production, "select public.set_batch_status($1,'quality_check')", [batch]);
    await db.as(u.production, "select public.set_batch_status($1,'completed')", [batch]);
    await expect(db.as(u.production, "select public.set_batch_status($1,'completed')", [batch])).rejects.toThrow(/invalid_transition/);
    expect(await stock(productA)).toBe("18.000");
  });

  it("ships an order, removing stock once per line", async () => {
    await db.as(u.sales, "select public.set_order_status($1,'shipped')", [order]);
    expect(await stock(productA)).toBe("13.000");
    await expect(db.as(u.sales, "select public.set_order_status($1,'shipped')", [order])).rejects.toThrow(/invalid_transition/);
  });

  it("rejects negative stock and ignores repeated submissions", async () => {
    await expect(db.as(u.inventory, "select public.record_movement($1,$2,$3,'issue',999,'',$4)", [orgA, productA, locationA, randomUUID()])).rejects.toThrow(/insufficient_stock/);
    await expect(db.as(u.inventory, "select public.record_movement($1,$2,$3,'adjustment',-1,'',$4)", [orgA, productA, locationA, randomUUID()])).rejects.toThrow(/note_required/);
    const key = randomUUID();
    await db.as(u.inventory, "select public.record_movement($1,$2,$3,'issue',9,'x',$4)", [orgA, productA, locationA, key]);
    await db.as(u.inventory, "select public.record_movement($1,$2,$3,'issue',9,'x',$4)", [orgA, productA, locationA, key]);
    expect(await stock(productA)).toBe("4.000");
    const low = await db.as(u.owner, "select * from public.notifications where type = 'low_stock'");
    expect(low).toHaveLength(1);
  });

  it("transfers between locations without changing the total", async () => {
    const second = await db.value(u.inventory, "insert into public.inventory_locations (organization_id, name) values ($1,'Second') returning id", [orgA]);
    await db.as(u.inventory, "select public.transfer_stock($1,$2,$3,$4,3,'',$5)", [orgA, productA, locationA, second, randomUUID()]);
    expect(await stock(productA)).toBe("4.000");
  });

  it("keeps products with history from being deleted", async () => {
    await expect(db.as(u.owner, "delete from public.products where id = $1", [productA])).rejects.toThrow(/foreign key/);
  });

  it("locks the unit once history exists", async () => {
    await expect(db.as(u.owner, "update public.products set unit = 'bottles' where id = $1", [productA])).rejects.toThrow(/unit_locked/);
  });

  it("ships one line from several locations and keeps ledger and balance equal", async () => {
    const split = await newProduct(u.owner, orgA, "SPLIT");
    const other = await db.value(u.inventory, "select id from public.inventory_locations where organization_id = $1 and name = 'Second'", [orgA]);
    for (const location of [locationA, other]) {
      await db.as(u.inventory, "select public.record_movement($1,$2,$3,'entry',10,'',$4)", [orgA, split, location, randomUUID()]);
    }
    await expect(db.as(u.inventory, "select public.record_movement($1,$2,$3,'issue',0.0001,'',$4)", [orgA, split, locationA, randomUUID()])).rejects.toThrow(/invalid_quantity/);
    const shipment = await db.value(u.sales, "select public.save_order($1, null, $2)", [orgA, { buyer_id: buyerA, currency: "EUR", items: [{ product_id: split, quantity: 15, unit_price: 1 }] }]);
    for (const status of ["confirmed", "ready", "shipped"]) await db.as(u.sales, "select public.set_order_status($1,$2)", [shipment, status]);
    expect(await stock(split)).toBe("5.000");
    const drift = await db.pg.query(`select s.product_id from public.stock_levels s where s.quantity <>
      (select coalesce(sum(m.quantity),0) from public.inventory_movements m where m.product_id = s.product_id and m.location_id = s.location_id)`);
    expect(drift.rows).toEqual([]);
    await db.as(u.sales, "select public.set_order_status($1,'delivered')", [shipment]);
    await db.pg.query("update public.orders set confirmed_at = null where id = $1", [shipment]); // keep the sales report fixture simple
  });

  it("reports sales per currency from real rows", async () => {
    const report = await db.value<{ sales_totals: { currency: string; total: number }[] }>(u.owner, "select public.org_report($1, current_date - 30, current_date)", [orgA]);
    expect(report.sales_totals).toEqual([{ currency: "MAD", total: 778.96, orders: 1 }]);
    const other = await db.value<{ sales_totals: unknown[] }>(u.outsider, "select public.org_report($1, current_date - 30, current_date)", [orgA]);
    expect(other.sales_totals).toEqual([]);
  });

  it("publishes traceability only when enabled, without internal ids", async () => {
    await db.as(u.admin, "insert into public.batch_publications (batch_id, organization_id) values ($1,$2)", [batch, orgA]);
    const token = await db.value(u.admin, "select token from public.batch_publications where batch_id = $1", [batch]);
    expect(await db.value(null, "select public.get_public_trace($1)", [token])).toBeNull();
    const file = `${orgA}/lab.pdf`;
    await db.as(u.admin, "insert into storage.objects (bucket_id, name) values ('documents', $1)", [file]);
    await db.as(u.admin, "insert into public.batch_documents (organization_id, batch_id, title, path, is_public) values ($1,$2,'Lab sheet',$3,true)", [orgA, batch, file]);
    const anonSees = async () => (await db.as(null, "select * from storage.objects where name = $1", [file])).length;
    expect(await anonSees()).toBe(0);
    await db.as(u.admin, "update public.batch_publications set is_enabled = true where batch_id = $1", [batch]);
    expect(await anonSees()).toBe(1);
    await db.as(u.admin, "update public.batch_documents set is_public = false where path = $1", [file]);
    expect(await anonSees()).toBe(0);
    const trace = await db.value<object>(null, "select public.get_public_trace($1)", [token]);
    const json = JSON.stringify(trace);
    for (const secret of [orgA, batch, productA, "320.5", "Buyer A", "owner@example.test"]) expect(json).not.toContain(secret);
    await db.as(u.admin, "select public.rotate_trace_token($1)", [batch]);
    expect(await db.value(null, "select public.get_public_trace($1)", [token])).toBeNull();
  });
});

describe("public catalogue", () => {
  const inquiry = (product: string, email = "lead@shop.test") => ({ company_name: "Shop", contact_name: "Lea", email, items: [{ product_id: product, quantity: 10 }] });

  it("is invisible until published and hides prices by default", async () => {
    expect(await db.value(null, "select public.get_public_catalog('cooperative-alpha')")).toBeNull();
    await db.as(u.owner, "update public.catalog_settings set is_published = true where organization_id = $1", [orgA]);
    await db.as(u.owner, "update public.products set is_public = true where id = $1", [productA]);
    const catalog = await db.value<{ products: Record<string, unknown>[] }>(null, "select public.get_public_catalog('cooperative-alpha')");
    expect(catalog.products).toHaveLength(1);
    expect(catalog.products[0].price).toBeNull();
    expect(Object.keys(catalog.products[0])).not.toContain("low_stock_threshold");
    expect(JSON.stringify(catalog)).not.toContain("320.5");
  });

  it("accepts an inquiry, notifies the team once and converts it to an order", async () => {
    await expect(db.as(null, "select public.submit_quote_request('cooperative-alpha', $1)", [inquiry(productB)])).rejects.toThrow(/product_not_found/);
    const quote = await db.value(null, "select public.submit_quote_request('cooperative-alpha', $1)", [inquiry(productA)]);
    expect(await db.as(u.sales, "select * from public.notifications where type = 'quote_request'")).toHaveLength(1);
    expect(await db.as(u.outsider, "select * from public.quote_requests")).toHaveLength(0);
    const orderId = await db.value(u.sales, "select public.convert_quote_request($1)", [quote]);
    expect(await db.value(u.sales, "select total::text from public.orders where id = $1", [orderId])).toBe("3205.00");
    await expect(db.as(u.sales, "select public.convert_quote_request($1)", [quote])).rejects.toThrow(/already_converted/);
  });

  it("rate limits repeated inquiries", async () => {
    const send = () => db.as(null, "select public.submit_quote_request('cooperative-alpha', $1, $2)", [inquiry(productA, "spam@x.test"), randomUUID()]);
    await send(); await send(); await send();
    await expect(send()).rejects.toThrow(/rate_limited/);
  });
});

describe("quotation conversion currencies", () => {
  it("keeps the products' currency and refuses to mix currencies", async () => {
    const eur = await newProduct(u.owner, orgA, "EUR-1");
    await db.as(u.owner, "update public.products set currency = 'EUR', is_public = true where id = $1", [eur]);
    const send = (email: string, products: string[]) => db.value(null, "select public.submit_quote_request('cooperative-alpha', $1, $2)",
      [{ company_name: "Euro", contact_name: "Max", email, items: products.map((product_id) => ({ product_id, quantity: 2 })) }, randomUUID()]);
    const only = await send("eur@shop.test", [eur]);
    const orderId = await db.value(u.sales, "select public.convert_quote_request($1)", [only]);
    expect(await db.value(u.sales, "select currency || ' ' || total::text from public.orders where id = $1", [orderId])).toBe("EUR 641.00");
    const mixed = await send("mix@shop.test", [eur, productA]);
    await expect(db.as(u.sales, "select public.convert_quote_request($1)", [mixed])).rejects.toThrow(/mixed_currencies/);
  });
});

describe("anonymous surface", () => {
  it("exposes only the intended functions", async () => {
    const rows = await db.pg.query<{ proname: string }>(
      "select proname from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute') order by 1");
    expect(rows.rows.map((r) => r.proname)).toEqual(["get_invitation", "get_public_catalog", "get_public_trace", "list_public_catalogs", "submit_quote_request"]);
  });
});

describe("members, payments, permits and costs", () => {
  const member = () => db.value(u.owner, "insert into public.members (organization_id, full_name) values ($1, 'Fatima') returning id", [orgA]);
  const deliver = (who: string, memberId: string) => db.value(who,
    "insert into public.member_entries (organization_id, member_id, kind, entry_date, material, quantity, unit, unit_price, amount) values ($1,$2,'delivery',current_date,'Argan',2.5,'kg',10.01,0) returning amount::text", [orgA, memberId]);

  it("computes delivery amounts and balances, and hides money from other roles", async () => {
    const id = await member();
    expect(await deliver(u.inventory, id)).toBe("25.03");
    await db.as(u.admin, "insert into public.member_entries (organization_id, member_id, kind, entry_date, amount) values ($1,$2,'payment',current_date,20)", [orgA, id]);
    expect(await db.value(u.owner, "select balance::text from public.member_balances where member_id = $1", [id])).toBe("5.03");
    expect(await db.as(u.inventory, "select 1 from public.member_entries where kind = 'payment'")).toHaveLength(0);
    await expect(db.as(u.inventory, "insert into public.member_entries (organization_id, member_id, kind, entry_date, amount) values ($1,$2,'payment',current_date,1)", [orgA, id])).rejects.toThrow(/row-level security/);
    for (const who of [u.viewer, u.sales, u.outsider]) {
      expect(await db.as(who, "select 1 from public.member_entries")).toHaveLength(0);
      expect(await db.as(who, "select 1 from public.members")).toHaveLength(0);
    }
  });

  it("allows voiding but never editing or deleting an entry", async () => {
    const id = await member();
    await deliver(u.owner, id);
    await expect(db.as(u.owner, "update public.member_entries set amount = 0 where member_id = $1", [id])).rejects.toThrow(/permission denied/);
    await expect(db.as(u.owner, "delete from public.member_entries where member_id = $1", [id])).rejects.toThrow(/permission denied/);
    expect(await db.as(u.owner, "update public.member_entries set voided_at = now() where member_id = $1 returning id", [id])).toHaveLength(1);
    expect(await db.as(u.owner, "update public.member_entries set voided_at = null where member_id = $1 returning id", [id])).toHaveLength(0);
    expect(await db.as(u.owner, "select 1 from public.member_balances where member_id = $1", [id])).toHaveLength(0);
  });

  it("does not let an entry point at another cooperative's member", async () => {
    const id = await member();
    await expect(db.as(u.outsider, "insert into public.member_entries (organization_id, member_id, kind, entry_date, amount) values ($1,$2,'payment',current_date,5)", [orgB, id])).rejects.toThrow(/foreign key/);
  });

  it("records buyer payments only on confirmed orders and never above the total", async () => {
    const order = await db.value(u.sales, "select public.save_order($1, null, $2)", [orgA, {
      buyer_id: buyerA, currency: "MAD", order_date: "2027-01-01", status: "draft", discount_amount: 0, tax_rate: 0, shipping_amount: 0,
      items: [{ product_id: productA, quantity: 1, unit_price: 100 }],
    }]);
    const pay = (who: string, amount: number) => db.as(who, "insert into public.order_payments (organization_id, order_id, amount, paid_on) values ($1,$2,$3,current_date)", [orgA, order, amount]);
    await expect(pay(u.owner, 10)).rejects.toThrow(/order_not_payable/);
    await db.as(u.sales, "select public.set_order_status($1, 'confirmed')", [order]);
    await expect(pay(u.viewer, 10)).rejects.toThrow(/row-level security/);
    await pay(u.sales, 60);
    await expect(pay(u.sales, 40.01)).rejects.toThrow(/overpayment/);
    expect(await db.value(u.viewer, "select balance::text || ' ' || (due_date - date '2027-01-01') from public.order_balances where order_id = $1", [order])).toBe("40.00 60");
    expect(await db.as(u.outsider, "select 1 from public.order_balances where order_id = $1", [order])).toHaveLength(0);
  });

  it("keeps permits and costs inside the cooperative and limited by role", async () => {
    await db.as(u.admin, "insert into public.permits (organization_id, title, expires_on) values ($1,'Sanitary permit','2027-06-01')", [orgA]);
    await expect(db.as(u.sales, "insert into public.permits (organization_id, title, expires_on) values ($1,'Other','2027-06-01')", [orgA])).rejects.toThrow(/row-level security/);
    await db.as(u.sales, "insert into public.product_costs (product_id, organization_id, material) values ($1,$2,80)", [productA, orgA]);
    await expect(db.as(u.outsider, "insert into public.product_costs (product_id, organization_id) values ($1,$2)", [productA, orgB])).rejects.toThrow();
    expect(await db.as(u.outsider, "select 1 from public.permits union all select 1 from public.product_costs")).toHaveLength(0);
  });
});

describe("best-before and stock health", () => {
  const health = (user: string) => db.as<{ level: string; days_left: number | null }>(user, "select level, days_left from public.product_stock_health where product_id = $1", [productA]);

  it("keeps stock health inside the organization and away from visitors", async () => {
    expect(await health(u.viewer)).toHaveLength(1);
    expect(await health(u.outsider)).toEqual([]);
    await expect(db.as(null, "select * from public.product_stock_health")).rejects.toThrow(/permission denied/);
  });

  it("lets production set a best-before date, but not sales or another cooperative", async () => {
    const batch = await db.value(u.production, "select public.save_batch($1, null, $2)", [orgA, { product_id: productA, planned_quantity: "10" }]);
    const set = (user: string, date: string) => db.as(user, "select public.set_best_before($1, $2)", [batch, date]);
    await set(u.production, "2099-01-01");
    await expect(set(u.sales, "2099-01-01")).rejects.toThrow(/forbidden/);
    await expect(set(u.outsider, "2099-01-01")).rejects.toThrow(/forbidden|not_found/);
    await expect(set(u.owner, "2000-01-01")).rejects.toThrow(/invalid_best_before/);
    expect(await db.value(u.viewer, "select best_before::text from public.production_batches where id = $1", [batch])).toBe("2099-01-01");
  });
});

describe("product translations", () => {
  it("lets the cooperative save them and shows them in its published catalogue only", async () => {
    const texts = { ar: { name: "زيت أركان" } };
    await db.as(u.owner, "update public.products set translations = $1, is_public = true, status = 'active' where id = $2", [texts, productA]);
    await db.as(u.outsider, "update public.products set translations = '{}' where id = $1", [productA]);
    expect(await db.value(u.viewer, "select translations from public.products where id = $1", [productA])).toEqual(texts);
    await db.pg.query("insert into public.catalog_settings (organization_id, is_published) values ($1, true) on conflict (organization_id) do update set is_published = true", [orgA]);
    const slug = await db.value(u.owner, "select slug from public.organizations where id = $1", [orgA]);
    const catalog = await db.value<{ products: { id: string; translations: unknown }[] }>(null, "select public.get_public_catalog($1)", [slug]);
    expect(catalog.products.find((p) => p.id === productA)?.translations).toEqual(texts);
  });
});
