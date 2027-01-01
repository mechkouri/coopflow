# Database schema

Defined in `supabase/migrations/`; TypeScript types are generated into `src/types/database.ts`.

Every tenant table carries `organization_id`. Child rows reference parents with composite keys
`(organization_id, id)`, so a row can never point into another cooperative.

| Area | Tables |
| --- | --- |
| Identity | `profiles`, `organizations`, `memberships`, `invitations` |
| Catalogue | `categories`, `products`, `product_images`, `catalog_settings` |
| Sales | `buyers`, `buyer_notes`, `orders`, `order_items`, `order_status_history`, `quote_requests`, `quote_request_items` |
| Operations | `production_batches`, `batch_events`, `order_batch_links`, `inventory_locations`, `inventory_movements`, `stock_levels` |
| Money and compliance | `members`, `member_entries`, `order_payments`, `product_costs`, `permits`; views `member_balances`, `order_balances` |
| Traceability | `batch_publications`, `batch_documents` |
| System | `notifications`, `notification_preferences`, `audit_logs`, `private.org_counters`, `private.rate_limits` |

Views `product_stock` and `buyer_stats` run with the caller's permissions.
Storage: `media` (public images, 5 MB) and `documents` (private PDF or image, 10 MB).

## Public functions (callable without signing in)
`get_public_catalog`, `list_public_catalogs`, `submit_quote_request`, `get_public_trace`, `get_invitation`.

## Checking a deployment
Run `scripts/schema-fingerprint.sql` on the database and compare with `node scripts/schema-fingerprint.ts`.
On 2027-01-01 the hosted project matched in all nine categories.

## Best-before and stock health (20270101200000)

- `production_batches.best_before`: optional date, set with `set_best_before` (owner, admin, production), also on completed batches. Shown on labels and the public batch page.
- `product_stock_health` view (caller's row level security): stock per product, level (healthy, low, out) and days of stock left at the pace of shipments and issues over the last 90 days (at least a 14-day window).
