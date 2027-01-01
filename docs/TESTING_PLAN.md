# Testing: plan and record

## Run on 2027-01-01
| Check | Result |
| --- | --- |
| ESLint, TypeScript, production build | Pass (also in CI) |
| Unit tests: money, CSV, permissions, validation, date ranges, translation keys | Pass |
| Database tests (PGlite): isolation, roles, orders, stock, production, invitations, public functions, seed | Pass |
| Browser tests (Chrome, 1440 px and 390 px): sign-in, register and catalogue pages in 3 languages without sideways scroll; private routes redirect; export returns 401; catalogue hides private data; form validation; unknown links | 10 pass |
| Hosted schema compared with tested schema | Identical |
| One quotation request sent from the public catalogue to the hosted database | Stored correctly |

Fixed during browser testing: sideways scrolling in Arabic; misplaced punctuation for English text on Arabic pages.

## Not tested
- Anything behind sign-in: registration email, onboarding, every dashboard screen and server action.
- Image and document uploads, invitation acceptance, password reset.
- Concurrent batch completion and concurrent stock issues.
- Screen readers, keyboard-only use, performance.

## Next
Sign in with a real account and walk the workflows in USER_FLOWS.md, then turn them into browser tests.
PGlite imitates only the parts of Supabase the migrations use, so hosted behaviour still needs these checks.
