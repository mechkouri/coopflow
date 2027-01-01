# Deployment

Live at https://coopflow.pages.dev (Cloudflare Workers through OpenNext, Supabase for data).
The app runs in the `coopflow` Worker. The short address is a Pages project in `pages-alias/` that forwards every
request to it; it only needs redeploying if that folder changes (`cd pages-alias && npx wrangler pages deploy`).
It uses the older Pages product, which Cloudflare now steers away from.
GitHub Pages cannot host it: the app renders on a server.

## Deploy

1. `npx wrangler login` once.
2. Create `.env.production.local` (never commit it) with `NEXT_PUBLIC_APP_URL` (the public https address) and a
   random `RATE_LIMIT_SALT`. The Supabase URL and publishable key come from `.env.local`.
3. `npm run deploy:cloudflare`

Values are read at build time, so rebuild after changing them. Deployment is manual; CI does not deploy.
Request handling lives in `src/middleware.ts` because the adapter only supports Node `proxy.ts` experimentally.

## Before real users

- Supabase Auth: set the Site URL and redirect URLs to the live address, configure SMTP, require email
  confirmation. Without SMTP, confirmation and reset emails do not reach the public.
- Add a CAPTCHA and turn on database backups (see SECURITY.md).
- The live site uses the same database as development, including the demo cooperative.
- Do **not** run `seed.sql` on a separate production database.
- Work through the "Not tested" list in TESTING_PLAN.md.
