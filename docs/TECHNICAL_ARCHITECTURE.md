# Technical architecture

One Next.js application talking to Supabase. There is no separate backend service.

```
Browser ── Next.js (server components, server actions, route handlers) ── Supabase (Postgres + Auth + Storage)
```

- `src/app/[locale]/` routes: `(auth)`, `onboarding`, `(dashboard)`, public `c/[slug]` and `t/[token]`.
- `src/features/<domain>/` schemas (Zod), server actions, forms and queries.
- `src/components/` shared interface; `src/lib/` formatting, permissions, i18n, Supabase clients.
- `src/middleware.ts` refreshes the session and applies locale routing.

## Decisions
| Decision | Reason |
| --- | --- |
| Authorisation lives in Postgres (RLS and functions) | Holds even if the interface has a bug or is bypassed |
| Multi-step writes are database functions | One transaction, role checks inside, no partial orders or stock |
| No service-role key anywhere | Nothing to leak; public data is served by narrow functions |
| Stock is a ledger plus balances with a non-negative constraint | Auditable; overdraw fails at the database |
| Money is `numeric`; the form preview uses integer cents | No floating-point totals |
| Server-rendered lists with URL parameters | Shareable, paginated, no client data cache |

Every form value is validated in the browser for feedback and again in the server action.
