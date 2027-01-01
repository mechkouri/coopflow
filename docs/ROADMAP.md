# Roadmap

Status: **Done** (built and tested) · **Checked** (main flow walked through by hand in a browser) · **Built** (not yet exercised in a browser) · **Open**.

| Feature | Status | Priority | Implementation notes | Tests | Outstanding issues |
| --- | --- | --- | --- | --- | --- |
| Schema, RLS, roles | Done | High | 6 migrations, applied to hosted project | Database tests, schema fingerprint | Foreign-key indexes flagged by advisor (info level) |
| Auth and onboarding | Checked | High | Supabase Auth, SSR sessions | Schemas, redirect safety | Own SMTP needed; password reset not run |
| Invitations and team | Checked | High | Copyable link | Database tests | No email delivery |
| Products and categories | Checked | High | | Database tests | No bulk actions in the interface; no custom units |
| Buyers | Checked | High | | Database isolation tests | |
| Orders and quotations | Checked | High | Totals in Postgres | Database and money tests | |
| Production | Checked | High | Board, table, detail | Database tests | Concurrency not tested on hosted database |
| Inventory | Checked | High | Ledger, warehouses, transfers | Database tests | Concurrency not tested on hosted database |
| Traceability | Done (public page) / Checked (admin) | High | QR, labels, documents | Seed and browser tests | Document upload not tested |
| Public catalogue and inquiry | Done | High | | Browser tests, one live submission | CAPTCHA before launch |
| Dashboard and analytics | Checked | Medium | One chart per currency | Date range and report function | |
| Quick actions menu | Checked | Medium | Ctrl/Cmd+K; record search limited to the cooperative | | Screen readers not tested |
| Production planner | Checked | High | Computed on request from orders, stock and batches | Unit tests | Rounds to 3 decimals; ignores lead times |
| Order again, WhatsApp links, getting started | Checked | Medium | No messages are sent by the app | WhatsApp number unit tests | |
| Members' deliveries and payments | Checked | High | Append-only entries, owners and admins; inventory records deliveries | Database security tests | Surplus (ristourne) distribution not built |
| Buyer payments and late list | Checked | High | Overpayment refused by the database | Database tests | No bank or invoice integration |
| Cost and margin, permits | Checked | Medium | | Database and unit tests | No permit file upload or email reminder |
| CSV exports | Built | Medium | 5,000 row limit | CSV unit tests, 401 check | |
| Notifications | Checked | Medium | In-app only | Database tests | Email not connected |
| English, French, Arabic | Done (public) / Checked (signed in, en and ar) | High | | Key parity, overflow checks | Translations need native review |
| Deployment | Done (public pages) | High | Cloudflare Workers | Browser tests against the live site | Signed-in pages not yet checked live; SMTP and CAPTCHA |
| AI helpers | Open | Low | Provider interface only | | No screen uses it |
| WhatsApp API, email, accounting, payments | Open | Low | Only share links for WhatsApp | | Credentials required |
