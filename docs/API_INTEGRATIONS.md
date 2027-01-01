# Integrations

Only Supabase is connected. Nothing else below works today.

| Integration | State | What it needs |
| --- | --- | --- |
| Supabase Auth, Postgres, Storage | Connected | |
| Transactional email | Not connected | SMTP or an email API; send from a server-side worker reading `notifications` |
| WhatsApp Business | Not started | Official Cloud API account and approved templates only |
| n8n / automation | Not started | Signed webhooks from the server |
| Accounting, payments | Not started | Provider choice and credentials |
| CSV | Export only | `/api/export/{orders,buyers,inventory,movements,production,sales}` |
| AI (OpenRouter) | Interface in `src/features/ai`, unused | `AI_PROVIDER`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, a per-cooperative quota and explicit user consent |
