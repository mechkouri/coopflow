export const roles = ["owner", "admin", "sales", "production", "inventory", "viewer"] as const;
export type Role = (typeof roles)[number];

// Mirrors the database policies and RPC checks. The database is the enforcement point;
// this map only decides what the interface offers.
const permissions = {
  "products.write": ["owner", "admin", "sales"],
  "products.delete": ["owner", "admin"],
  "buyers.write": ["owner", "admin", "sales"],
  "orders.write": ["owner", "admin", "sales"],
  "production.write": ["owner", "admin", "production"],
  "inventory.write": ["owner", "admin", "inventory"],
  "traceability.write": ["owner", "admin"],
  "catalog.write": ["owner", "admin"],
  "organization.write": ["owner", "admin"],
  "team.manage": ["owner", "admin"],
  "members.write": ["owner", "admin"],
  "deliveries.write": ["owner", "admin", "inventory"],
  "payments.write": ["owner", "admin", "sales"],
  "permits.write": ["owner", "admin"],
  "costs.write": ["owner", "admin", "sales"],
} satisfies Record<string, Role[]>;

export type Permission = keyof typeof permissions;
export const can = (role: Role, permission: Permission) => (permissions[permission] as Role[]).includes(role);
