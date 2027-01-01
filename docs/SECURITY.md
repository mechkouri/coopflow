# Security

## Controls
- Row level security on every public table; the anonymous role has no table access at all.
- Role checks inside every write function; organization and role are never taken from the browser on trust.
- Composite foreign keys prevent cross-tenant references; `organization_id` cannot be changed.
- Public pages use functions that return an explicit list of fields.
- Uploads are identified by content, size-limited, and stored under the cooperative's folder.
- Invitation tokens are stored hashed and bound to a confirmed email address.
- CSV exports neutralise spreadsheet formulas. Redirect targets must be same-site paths.
- Audit log for team, token and stock-adjustment events.
- Public inquiry form: honeypot, validation and database rate limits (per client, per email, per cooperative).

## Accepted risks and limits
- The Supabase advisor reports `SECURITY DEFINER` functions as callable. This is intentional: each one checks the
  caller's role or returns only public fields.
- The public inquiry function can be called directly with the publishable key and a made-up client value. The
  per-email and per-cooperative limits still apply, but someone could use up a cooperative's hourly inquiry
  quota. Add a CAPTCHA or edge rate limit before a public launch.
- Client rate limiting relies on `x-forwarded-for`, which is only trustworthy behind a host that sets it.
- Public image and document paths contain the cooperative's UUID. It grants no access.
- A signed document link stays valid for up to 10 minutes after the page is revoked.
- Sign-in attempt limits are Supabase Auth's defaults. Turn on leaked-password protection and, for owners, MFA.
- No content security policy header yet.

## Secrets
Only `.env.example` is committed. The app needs no service-role key.
