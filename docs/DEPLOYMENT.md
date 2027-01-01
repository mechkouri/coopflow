# Deployment

Not deployed yet.

1. Create a Supabase project and apply the migrations. Do **not** run `seed.sql` on production.
2. Import the GitHub repository into Vercel (Next.js preset).
3. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL` (the public https
   address) and a random `RATE_LIMIT_SALT`.
4. In Supabase Auth: set the Site URL and redirect URLs, configure SMTP, require email confirmation.
5. Optional custom domain, for example through Cloudflare DNS.

Before launch: work through the "Not tested" list in TESTING_PLAN.md and the limits in SECURITY.md, and turn on
database backups.
