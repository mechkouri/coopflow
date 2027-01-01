# Roadmap

Status: **Done** (built and tested) · **Built** (compiles, not yet exercised in a browser) · **Open**.

| Feature | Status | Priority | Implementation notes | Tests | Outstanding issues |
| --- | --- | --- | --- | --- | --- |
| Schema, RLS, roles | Done | High | 5 migrations, applied to hosted project | Database tests, schema fingerprint | Foreign-key indexes flagged by advisor (info level) |
| Auth and onboarding | Built | High | Supabase Auth, SSR sessions | Schemas, redirect safety | Own SMTP needed; flow not run end to end |
| Invitations and team | Built | High | Copyable link | Database tests | No email delivery |
| Products and categories | Built | High | | Database tests | No bulk actions in the interface; no custom units |
| Buyers | Built | High | | Database isolation tests | |
| Orders and quotations | Built | High | Totals in Postgres | Database and money tests | |
| Production | Built | High | Board, table, detail | Database tests | Concurrency not tested on hosted database |
| Inventory | Built | High | Ledger, warehouses, transfers | Database tests | Concurrency not tested on hosted database |
| Traceability | Done (public page) / Built (admin) | High | QR, labels, documents | Seed and browser tests | Document upload not tested |
| Public catalogue and inquiry | Done | High | | Browser tests, one live submission | CAPTCHA before launch |
| Dashboard and analytics | Built | Medium | One chart per currency | Date range and report function | |
| CSV exports | Built | Medium | 5,000 row limit | CSV unit tests, 401 check | |
| Notifications | Built | Medium | In-app only | Database tests | Email not connected |
| English, French, Arabic | Done (public) / Built (signed in) | High | | Key parity, overflow checks | Translations need native review |
| Deployment | Open | High | Vercel planned | | See DEPLOYMENT.md |
| AI helpers | Open | Low | Provider interface only | | No screen uses it |
| WhatsApp, email, accounting, payments | Open | Low | Not started | | Credentials required |
