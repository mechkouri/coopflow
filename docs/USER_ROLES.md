# User roles

All members can read their cooperative's operational data. Writing depends on the role.

| Action | Owner | Admin | Sales | Production | Inventory | Viewer |
| --- | :-: | :-: | :-: | :-: | :-: | :-: |
| Products, categories | ✓ | ✓ | ✓ | | | |
| Delete a product | ✓ | ✓ | | | | |
| Buyers, orders, quotation requests | ✓ | ✓ | ✓ | | | |
| Production batches | ✓ | ✓ | | ✓ | | |
| Link a batch to an order | ✓ | ✓ | ✓ | ✓ | | |
| Stock movements, warehouses | ✓ | ✓ | | | ✓ | |
| Traceability, catalogue, cooperative settings | ✓ | ✓ | | | | |
| Team and audit log | ✓ | ✓ | | | | |
| Members: add, edit, pay, cancel an entry, see balances | ✓ | ✓ | | | | |
| Members: see names and record or see deliveries | ✓ | ✓ | | | ✓ | |
| Buyer payments: record and cancel (everyone can see them) | ✓ | ✓ | ✓ | | | |
| Product costs (everyone can see them) | ✓ | ✓ | ✓ | | | |
| Permits (everyone can see them) | ✓ | ✓ | | | | |

Only an owner can grant, change or remove the owner role, and the last owner cannot be removed.
The database enforces this; `src/lib/permissions` only decides what the interface offers.
