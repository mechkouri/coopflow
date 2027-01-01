# CoopFlow

**One workspace. Every product. Every order.**

A multi-tenant B2B operations platform for artisan and agricultural cooperatives: products, buyers, wholesale
orders, production, inventory and batch traceability, with a public wholesale catalogue. English, French and
Arabic (right-to-left). Default currency MAD; currencies are never converted or added together.

![Public catalogue](docs/screenshots/catalogue.jpg)

## Status

Early build. Public pages, database rules and business operations are tested. The signed-in screens compile and
are type-checked; the main flows were walked through once by hand, not yet by automated tests. It is live at https://coopflow.saidmechkouri.workers.dev but not production-ready.
See [docs/TESTING_PLAN.md](docs/TESTING_PLAN.md) and [docs/ROADMAP.md](docs/ROADMAP.md).

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase (Postgres, Auth, Storage, row level
security), next-intl, Zod, React Hook Form, TanStack Table, Recharts, Vitest, Playwright.

## Setup

Requires Node 24 and a Supabase project.

```bash
npm ci
cp .env.example .env.local   # fill in the Supabase URL and publishable key
```

1. Apply the files in `supabase/migrations/` in order (`supabase db push`, or the SQL editor).
2. Optionally run `supabase/seed.sql` for a fictional demo cooperative.
3. In Supabase Auth settings, set the Site URL to your app URL.
4. `npm run dev`, then open http://localhost:3000 and register.

Supabase's built-in email sender is heavily limited; configure your own SMTP before real use.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Develop, build, serve |
| `npm run lint` / `typecheck` | Static checks |
| `npm test` | Unit tests and database tests (in-process Postgres, no Docker) |
| `npm run test:e2e` | Browser tests; needs a build, Google Chrome and the seeded database |
| `node scripts/gen-types.ts` | Regenerate `src/types/database.ts` after a schema change |

## Documentation

[Product](docs/PRODUCT_SPEC.md) · [Architecture](docs/TECHNICAL_ARCHITECTURE.md) · [Database](docs/DATABASE_SCHEMA.md) ·
[Roles](docs/USER_ROLES.md) · [Design](docs/DESIGN_SYSTEM.md) · [User flows](docs/USER_FLOWS.md) ·
[Security](docs/SECURITY.md) · [Deployment](docs/DEPLOYMENT.md) · [Integrations](docs/API_INTEGRATIONS.md) · [Image credits](docs/IMAGE_CREDITS.md)
